import { createHash, createHmac } from "node:crypto";

export const VSMI_TICK_MS = 1_000;
export const VSMI_EPOCH_MS = 30 * 24 * 60 * 60 * 1_000;
export const VSMI_MODEL_VERSION = "VSMI-RSJ-1.0" as const;

export type VSMIRegime = 0 | 1 | 2;
export type VSMIRegimeConfig = {
  name: "CALM" | "NORMAL" | "STRESS";
  varianceMultiplier: number;
  volOfVolMultiplier: number;
  jumpIntensity: number;
  jumpMean: number;
  jumpStdDev: number;
};

export type VSMIProfile = {
  symbol: string;
  name: string;
  targetVolatilityPct: number;
  theta: number;
  basePrice: number;
  kappa: number;
  xi: number;
  rho: number;
  regimes: [VSMIRegimeConfig, VSMIRegimeConfig, VSMIRegimeConfig];
  transitionRates: {
    calmToNormal: number;
    normalToCalm: number;
    normalToStress: number;
    stressToNormal: number;
  };
  jumpDecayPerYear: number;
  jumpExcitationPerEvent: number;
  drift: number;
  decimals: number;
};

export type VSMIState = {
  tick: number;
  price: number;
  variance: number;
  regime: VSMIRegime;
  jumpIntensity: number;
  integrityHash: string;
};

export type VSMITick = {
  tick: number;
  time: number;
  price: number;
  variance?: number;
  regime: VSMIRegime;
  jumpIntensity: number;
  source: "VARBAN_VSMI";
  modelVersion: typeof VSMI_MODEL_VERSION;
  seedEpoch: number;
  seedCommitment: string;
  previousHash: string;
  integrityHash: string;
};

const profile = (target: number): VSMIProfile => ({
  symbol: `VSMI-${target}`,
  name: `Varban Synthetic Volatility ${target}`,
  targetVolatilityPct: target,
  theta: (target / 100) ** 2,
  basePrice: 1_000,
  kappa: 2.4,
  xi: Math.max(0.08, (target / 100) * 0.55),
  rho: -0.35,
  regimes: [
    { name: "CALM", varianceMultiplier: 0.5, volOfVolMultiplier: 0.7, jumpIntensity: 8, jumpMean: -0.00005, jumpStdDev: 0.001 },
    { name: "NORMAL", varianceMultiplier: 1, volOfVolMultiplier: 1, jumpIntensity: 18, jumpMean: -0.00015, jumpStdDev: 0.0025 },
    { name: "STRESS", varianceMultiplier: 2.6666666667, volOfVolMultiplier: 1.6, jumpIntensity: 60, jumpMean: -0.0005, jumpStdDev: 0.007 },
  ],
  transitionRates: {
    calmToNormal: 20,
    normalToCalm: 28.5714285714,
    normalToStress: 12,
    stressToNormal: 28,
  },
  jumpDecayPerYear: 18,
  jumpExcitationPerEvent: 6,
  drift: 0,
  decimals: 4,
});

export const VSMI_PROFILES: Record<string, VSMIProfile> = Object.fromEntries(
  [10, 25, 50, 75, 100].map(target => {
    const item = profile(target);
    return [item.symbol, item];
  }),
);

function digest(secret: string, input: string): Buffer {
  return createHmac("sha256", secret).update(input).digest();
}

function uniform(secret: string, context: string): number {
  const bytes = digest(secret, context);
  return (bytes.readUIntBE(0, 6) + 0.5) / 281_474_976_710_656;
}

function normal(secret: string, context: string): number {
  const u1 = uniform(secret, context + ":u1");
  const u2 = uniform(secret, context + ":u2");
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function poisson(secret: string, context: string, intensity: number): number {
  if (intensity <= 0) return 0;
  const limit = Math.exp(-intensity);
  let product = 1;
  let count = 0;
  do {
    count++;
    product *= uniform(secret, context + ":p:" + count);
  } while (product > limit && count < 32);
  return count - 1;
}

function transitionRegime(
  secret: string,
  context: string,
  current: VSMIRegime,
  rates: VSMIProfile["transitionRates"],
  dt: number,
): VSMIRegime {
  const draw = uniform(secret, context + ":regime");
  if (current === 0) return draw < rates.calmToNormal * dt ? 1 : 0;
  if (current === 2) return draw < rates.stressToNormal * dt ? 1 : 2;
  const total = rates.normalToCalm + rates.normalToStress;
  if (draw >= total * dt) return 1;
  return uniform(secret, context + ":regime-destination") < rates.normalToCalm / total ? 0 : 2;
}

export function getVSMISeedEpoch(at: number): number {
  return Math.floor(at / VSMI_EPOCH_MS);
}

function getVSMIEpochSeed(secret: string, symbol: string, epoch: number): Buffer {
  return digest(secret, `VSMI|seed-epoch|v1|${symbol}|${epoch}`);
}

export function getVSMISeedCommitment(secret: string, symbol: string, epoch: number): string {
  return createHash("sha256").update(getVSMIEpochSeed(secret, symbol, epoch)).digest("hex");
}

/**
 * Varban RSJ model: regime-switching Heston-style variance plus a
 * self-exciting (Hawkes-style) compound-Poisson jump process.
 */
export function stepVSMI(
  secret: string,
  config: VSMIProfile,
  previous: VSMIState,
  tick: number,
): VSMITick {
  if (secret.length < 32) throw new Error("VSMI_ENGINE_SECRET must contain at least 32 characters.");
  if (!Number.isSafeInteger(tick) || tick <= previous.tick) throw new Error("VSMI tick sequence must increase.");
  if (config.jumpExcitationPerEvent >= config.jumpDecayPerYear) throw new Error("VSMI Hawkes branching ratio must remain below one.");
  if (!Number.isFinite(previous.price) || previous.price <= 0 ||
      !Number.isFinite(previous.variance) || previous.variance < 0 ||
      !Number.isInteger(previous.regime) || previous.regime < 0 || previous.regime > 2 ||
      !Number.isFinite(previous.jumpIntensity) || previous.jumpIntensity < 0) {
    throw new Error("Invalid prior VSMI state.");
  }

  const time = tick * VSMI_TICK_MS;
  const epoch = getVSMISeedEpoch(time);
  const context = `VSMI|RSJ-1.0|${config.symbol}|${epoch}|${tick}`;
  const epochStreamKey = getVSMIEpochSeed(secret, config.symbol, epoch).toString("hex");
  const dt = VSMI_TICK_MS / 1_000 / (365.25 * 24 * 60 * 60);
  const regime = transitionRegime(epochStreamKey, context, previous.regime, config.transitionRates, dt);
  const regimeConfig = config.regimes[regime];
  const variance = Math.max(0, previous.variance);
  const zVariance = normal(epochStreamKey, context + ":variance");
  const zIndependent = normal(epochStreamKey, context + ":price");
  const zPrice = config.rho * zVariance + Math.sqrt(1 - config.rho ** 2) * zIndependent;

  const regimeTheta = config.theta * regimeConfig.varianceMultiplier;
  const nextVariance = Math.max(
    0,
    variance + config.kappa * (regimeTheta - variance) * dt +
      config.xi * regimeConfig.volOfVolMultiplier * Math.sqrt(variance) * Math.sqrt(dt) * zVariance,
  );

  const baseIntensity = regimeConfig.jumpIntensity;
  const decayedIntensity = baseIntensity +
    (previous.jumpIntensity - baseIntensity) * Math.exp(-config.jumpDecayPerYear * dt);
  const jumpCount = poisson(epochStreamKey, context, decayedIntensity * dt);
  const nextJumpIntensity = decayedIntensity + config.jumpExcitationPerEvent * jumpCount;
  const jumpCompensator = Math.exp(regimeConfig.jumpMean + 0.5 * regimeConfig.jumpStdDev ** 2) - 1;
  let jumpSum = 0;
  for (let index = 0; index < jumpCount; index++) {
    jumpSum += regimeConfig.jumpMean +
      regimeConfig.jumpStdDev * normal(epochStreamKey, context + `:jump:${index}`);
  }

  const logReturn = (config.drift - 0.5 * variance - decayedIntensity * jumpCompensator) * dt +
    Math.sqrt(variance * dt) * zPrice + jumpSum;
  const rawPrice = previous.price * Math.exp(logReturn);
  if (!Number.isFinite(rawPrice) || rawPrice <= 0) throw new Error("VSMI generated an invalid price; market must be suspended.");
  const price = Number(rawPrice.toFixed(config.decimals));
  if (!Number.isFinite(price) || price <= 0) throw new Error("VSMI price failed publication precision checks.");

  const previousHash = previous.integrityHash;
  if (typeof previousHash !== "string" || !/^[a-f0-9]{64}$/i.test(previousHash)) {
    throw new Error("VSMI previous tick integrity hash is invalid.");
  }
  const seedCommitment = getVSMISeedCommitment(secret, config.symbol, epoch);
  const payload = [
    config.symbol, tick, time, price, nextVariance, regime, nextJumpIntensity,
    "VARBAN_VSMI", VSMI_MODEL_VERSION, epoch, seedCommitment,
  ].join("|");
  const integrityHash = createHash("sha256").update(previousHash).update("|").update(payload).digest("hex");

  return {
    tick,
    time,
    price,
    variance: nextVariance,
    regime,
    jumpIntensity: nextJumpIntensity,
    source: "VARBAN_VSMI",
    modelVersion: VSMI_MODEL_VERSION,
    seedEpoch: epoch,
    seedCommitment,
    previousHash,
    integrityHash,
  };
}
