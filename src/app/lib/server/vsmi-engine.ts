import "server-only";
import { createHash } from "node:crypto";
import { neon } from "@neondatabase/serverless";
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

type VSMIWriteRow = { updated: number; inserted: number };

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
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("VSMI_DATABASE_NOT_CONFIGURED");

  const sql = neon(databaseUrl);

  for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt++) {
    const rows = await sql`
      SELECT last_tick::text AS last_tick, last_price::text AS last_price,
             variance, regime, jump_intensity, integrity_hash
      FROM public.vsmi_market_state
      WHERE symbol = ${symbol}
      LIMIT 1
    ` as VSMIStateRow[];

    if (!rows.length) {
      const bootstrapTick = Math.max(0, targetTick - 1);
      const genesisRegime = 1 as const;
      const genesisJumpIntensity = config.regimes[genesisRegime].jumpIntensity;
      const genesis = makeGenesisTick(
        symbol, bootstrapTick, config.basePrice, config.theta,
        genesisRegime, genesisJumpIntensity, secret,
      );
      await sql`
        WITH created_state AS (
          INSERT INTO public.vsmi_market_state
            (symbol, last_tick, last_price, variance, regime, jump_intensity,
             integrity_hash, model_version, target_volatility_pct, source, seed_epoch, updated_at)
          VALUES
            (${symbol}, ${bootstrapTick}, ${config.basePrice}, ${config.theta},
             ${genesisRegime}, ${genesisJumpIntensity}, ${genesis.integrityHash},
             ${VSMI_MODEL_VERSION}, ${config.targetVolatilityPct}, 'VARBAN_VSMI',
             ${genesis.seedEpoch}, NOW())
          ON CONFLICT (symbol) DO NOTHING
          RETURNING symbol
        ),
        created_tick AS (
          INSERT INTO public.vsmi_ticks
            (symbol, tick, tick_time, price, variance, regime, jump_intensity,
             source, model_version, seed_epoch, seed_commitment, previous_hash, integrity_hash)
          SELECT ${symbol}, ${bootstrapTick}, to_timestamp(${genesis.time} / 1000.0),
                 ${config.basePrice}, ${config.theta}, ${genesisRegime}, ${genesisJumpIntensity},
                 'VARBAN_VSMI', ${VSMI_MODEL_VERSION}, ${genesis.seedEpoch},
                 ${genesis.seedCommitment}, ${genesis.previousHash}, ${genesis.integrityHash}
          FROM created_state
          RETURNING tick
        )
        SELECT (SELECT count(*) FROM created_state)::int AS state_created,
               (SELECT count(*) FROM created_tick)::int AS tick_created
      `;
      continue;
    }

    const state: VSMIState = {
      tick: Number(rows[0].last_tick),
      price: Number(rows[0].last_price),
      variance: Number(rows[0].variance),
      regime: Number(rows[0].regime) as 0 | 1 | 2,
      jumpIntensity: Number(rows[0].jump_intensity),
      integrityHash: rows[0].integrity_hash,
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

    const payload = JSON.stringify(emitted.map(tick => ({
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
    })));

    const outcome = await sql`
      WITH advanced AS (
        UPDATE public.vsmi_market_state
        SET last_tick = ${nextState.tick},
            last_price = ${nextState.price},
            variance = ${nextState.variance},
            regime = ${nextState.regime},
            jump_intensity = ${nextState.jumpIntensity},
            integrity_hash = ${nextState.integrityHash},
            seed_epoch = ${getVSMISeedEpoch(nextState.tick * VSMI_TICK_MS)},
            updated_at = NOW()
        WHERE symbol = ${symbol}
          AND last_tick = ${state.tick}
          AND integrity_hash = ${state.integrityHash}
        RETURNING symbol
      ),
      inserted AS (
        INSERT INTO public.vsmi_ticks
          (symbol, tick, tick_time, price, variance, regime, jump_intensity,
           source, model_version, seed_epoch, seed_commitment, previous_hash, integrity_hash)
        SELECT ${symbol}, item.tick, to_timestamp(item.time / 1000.0), item.price,
               item.variance, item.regime, item.jump_intensity, item.source,
               item.model_version, item.seed_epoch, item.seed_commitment,
               item.previous_hash, item.integrity_hash
        FROM jsonb_to_recordset(${payload}::jsonb) AS item(
          tick bigint, time bigint, price numeric, variance double precision,
          regime smallint, jump_intensity double precision, source text, model_version text,
          seed_epoch bigint, seed_commitment text, previous_hash text, integrity_hash text
        )
        WHERE EXISTS (SELECT 1 FROM advanced)
        RETURNING tick
      )
      SELECT (SELECT count(*) FROM advanced)::int AS updated,
             (SELECT count(*) FROM inserted)::int AS inserted
    ` as VSMIWriteRow[];

    const updated = Number(outcome[0]?.updated || 0);
    const inserted = Number(outcome[0]?.inserted || 0);
    if (updated === 1 && inserted === emitted.length) {
      return {
        symbol,
        ticks: emitted,
        currentTick: nextState.tick,
        caughtUp: nextState.tick >= targetTick,
        tradingEnabled: false,
      };
    }
    if (updated === 1) throw new Error("VSMI_TICK_COMMIT_MISMATCH");
    // Another request won the optimistic state compare-and-swap. Re-read and retry.
  }

  throw new Error("VSMI_WRITE_CONTENTION");
}
