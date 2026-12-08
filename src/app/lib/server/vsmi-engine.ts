import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  VSMI_PROFILES,
  VSMI_TICK_MS,
  VSMI_MODEL_VERSION,
  getVSMISeedEpoch,
  getVSMISeedCommitment,
  stepVSMI,
  type VSMIState,
  type VSMITick,
} from "@/app/lib/vsmi/model";

const MAX_STEPS_PER_REQUEST = 100;
const MAX_WRITE_ATTEMPTS = 5;
const GENESIS_HASH = "0".repeat(64);

type VSMIStateRow = {
  last_tick: string | number;
  last_price: string | number;
  variance: number;
  regime: number;
  jump_intensity: number;
  integrity_hash: string;
};

export type VSMIAdvanceResult = {
  symbol: string;
  ticks: VSMITick[];
  currentTick: number;
  caughtUp: boolean;
  tradingEnabled: false;
};

function makeGenesisTick(
  symbol: string,
  tick: number,
  price: number,
  variance: number,
  regime: 0 | 1 | 2,
  jumpIntensity: number,
  secret: string,
): VSMITick {
  const time = tick * VSMI_TICK_MS;
  const seedEpoch = getVSMISeedEpoch(time);
  const seedCommitment = getVSMISeedCommitment(secret, symbol, seedEpoch);
  const payload = [
    symbol, tick, time, price, variance, regime, jumpIntensity,
    "VARBAN_VSMI", VSMI_MODEL_VERSION, seedEpoch, seedCommitment,
  ].join("|");
  const integrityHash = createHash("sha256").update(GENESIS_HASH).update("|").update(payload).digest("hex");
  return {
    tick, time, price, variance, regime, jumpIntensity,
    source: "VARBAN_VSMI", modelVersion: VSMI_MODEL_VERSION,
    seedEpoch, seedCommitment, previousHash: GENESIS_HASH, integrityHash,
  };
}

export async function advanceVSMIMarket(
  symbol: string,
  targetTick = Math.floor(Date.now() / VSMI_TICK_MS),
): Promise<VSMIAdvanceResult> {
  const config = VSMI_PROFILES[symbol];
  if (!config) throw new Error("VSMI_MARKET_NOT_FOUND");
  const secret = process.env.VSMI_ENGINE_SECRET;
  if (!secret || secret.length < 32) throw new Error("VSMI_ENGINE_SECRET must contain at least 32 characters.");
  if (!Number.isSafeInteger(targetTick) || targetTick < 0) throw new Error("VSMI_INVALID_TARGET_TICK");
  const supabase = createAdminClient();

  for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt++) {
    const { data: row, error: readError } = await supabase
      .from("vsmi_market_state")
      .select("last_tick,last_price,variance,regime,jump_intensity,integrity_hash")
      .eq("symbol", symbol)
      .maybeSingle();
    if (readError) throw new Error(`VSMI_STATE_READ_FAILED: ${readError.message}`);

    if (!row) {
      const bootstrapTick = Math.max(0, targetTick - 1);
      const genesisRegime = 1 as const;
      const genesisJumpIntensity = config.regimes[genesisRegime].jumpIntensity;
      const genesis = makeGenesisTick(
        symbol, bootstrapTick, config.basePrice, config.theta,
        genesisRegime, genesisJumpIntensity, secret,
      );
      const { data: bootstrapped, error: bootstrapError } = await supabase.rpc("vsmi_bootstrap_state", {
        p_symbol: symbol,
        p_target_volatility_pct: config.targetVolatilityPct,
        p_tick: {
          tick: genesis.tick,
          time: genesis.time,
          price: genesis.price,
          variance: genesis.variance,
          regime: genesis.regime,
          jump_intensity: genesis.jumpIntensity,
          source: genesis.source,
          model_version: genesis.modelVersion,
          seed_epoch: genesis.seedEpoch,
          seed_commitment: genesis.seedCommitment,
          previous_hash: genesis.previousHash,
          integrity_hash: genesis.integrityHash,
        },
      });
      if (bootstrapError) throw new Error(`VSMI_BOOTSTRAP_FAILED: ${bootstrapError.message}`);
      if (bootstrapped !== true) continue;
      continue;
    }

    const state: VSMIState = {
      tick: Number((row as unknown as VSMIStateRow).last_tick),
      price: Number((row as unknown as VSMIStateRow).last_price),
      variance: Number((row as unknown as VSMIStateRow).variance),
      regime: Number((row as unknown as VSMIStateRow).regime) as 0 | 1 | 2,
      jumpIntensity: Number((row as unknown as VSMIStateRow).jump_intensity),
      integrityHash: (row as unknown as VSMIStateRow).integrity_hash,
    };
    if (!Number.isSafeInteger(state.tick) || !Number.isFinite(state.price) ||
        state.price <= 0 || !Number.isFinite(state.variance) || state.variance < 0 ||
        !Number.isInteger(state.regime) || state.regime < 0 || state.regime > 2 ||
        !Number.isFinite(state.jumpIntensity) || state.jumpIntensity < 0 ||
        !/^[a-f0-9]{64}$/i.test(state.integrityHash)) {
      throw new Error("VSMI_STATE_CORRUPT");
    }
    if (state.tick >= targetTick) {
      return { symbol, ticks: [], currentTick: state.tick, caughtUp: true, tradingEnabled: false };
    }

    const endTick = Math.min(targetTick, state.tick + MAX_STEPS_PER_REQUEST);
    const emitted: VSMITick[] = [];
    let nextState = state;
    for (let tick = state.tick + 1; tick <= endTick; tick++) {
      const next = stepVSMI(secret, config, nextState, tick);
      emitted.push(next);
      nextState = {
        tick: next.tick,
        price: next.price,
        variance: next.variance ?? config.theta,
        regime: next.regime,
        jumpIntensity: next.jumpIntensity,
        integrityHash: next.integrityHash,
      };
    }

    const payload = emitted.map(tick => ({
      tick: tick.tick,
      time: tick.time,
      price: tick.price,
      variance: tick.variance,
      regime: tick.regime,
      jump_intensity: tick.jumpIntensity,
      source: tick.source,
      model_version: tick.modelVersion,
      seed_epoch: tick.seedEpoch,
      seed_commitment: tick.seedCommitment,
      previous_hash: tick.previousHash,
      integrity_hash: tick.integrityHash,
    }));

    const { data: committed, error: commitError } = await supabase.rpc("vsmi_commit_ticks", {
      p_symbol: symbol,
      p_expected_tick: state.tick,
      p_expected_hash: state.integrityHash,
      p_ticks: payload,
    });
    if (commitError) throw new Error(`VSMI_TICK_COMMIT_FAILED: ${commitError.message}`);
    if (committed === true) {
      return {
        symbol,
        ticks: emitted,
        currentTick: nextState.tick,
        caughtUp: nextState.tick >= targetTick,
        tradingEnabled: false,
      };
    }
    // Another request won the optimistic state compare-and-swap. Re-read and retry.
  }

  throw new Error("VSMI_WRITE_CONTENTION");
}
