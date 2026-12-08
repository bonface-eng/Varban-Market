# VSMI engine foundation and operating controls

## What has been implemented

The repository contains a first-party Varban synthetic price engine, model version `VSMI-RSJ-1.0`, separate from both the Deriv external tick path and the legacy Varban demo generator.

- Profiles: `VSMI-10`, `VSMI-25`, `VSMI-50`, `VSMI-75`, `VSMI-100`.
- Model: A Varban Regime-Switching Jump (RSJ) model: three-state CALM/NORMAL/STRESS Markov regimes, regime-conditioned Heston-style stochastic variance, correlated price/variance shocks, and a Hawkes-style self-exciting compound-Poisson jump process.
- Tick cadence: one second, assigned by server UTC time.
- Random stream: server-only keyed HMAC-SHA-256 pseudorandom values, namespaced by instrument, model version, 30-day seed epoch and tick sequence.
- Regime calibration: stationary weights 50% / 35% / 15%, with variance multipliers 0.50 / 1.00 / 2.6666666667 so the weighted long-run diffusion target remains normalized.
- Jump dynamics: regime-specific base intensities and jump distributions, mean-reverting jump intensity, and per-jump Hawkes-style excitation to model clustered jumps. The current excitation/decay ratio is 6/18 = 1/3, below the Hawkes stability boundary of 1.
- Integrity: per-tick SHA-256 hash chain, seed-epoch commitment, monotonically increasing tick sequence, and append-only PostgreSQL tick rows.
- Persistence: Supabase PostgreSQL with service-role-only RPCs performs an optimistic state compare-and-swap and inserts each complete tick batch atomically. Concurrent requests retry from the winning state.
- API: authenticated, read-only `GET /api/vsmi/ticks?symbol=VSMI-10`. It does not call Deriv, exchange APIs or the legacy synthetic engine.
- Execution: explicitly disabled. The API returns `tradingEnabled: false`.

## Required deployment configuration

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and server-only `SUPABASE_SECRET_KEY` for the target Supabase project. Apply `db/migrations/20261208_001_vsmi_engine_supabase.sql` before enabling the endpoint. Also set `VSMI_ENGINE_SECRET` as a server-only Vercel Environment Variable for the required deployment environments. Generate a unique value with:

```bash
openssl rand -hex 32
```

Requirements:
- Minimum 32 characters; use at least 256 bits of random entropy.
- Never use a `NEXT_PUBLIC_` prefix.
- Never commit the secret, paste it into issue/PR comments, or reuse a Deriv/provider API credential.
- VSMI persistence uses the server-only Supabase secret key and does not access Firebase or Firestore. Other application routes still use Firebase Auth until the wider migration is complete.
- If the secret is absent or shorter than 32 characters, the API fails closed with `VSMI_ENGINE_NOT_CONFIGURED`.

The repository's `.env.example` contains placeholders only. Project API credentials are configured in ignored local/preview/production environment files and are not committed.

## Supabase PostgreSQL records

- `public.vsmi_market_state`: latest tick, price, instantaneous variance, current regime, self-exciting jump intensity, model version, profile target, seed epoch, integrity hash and update timestamp.
- `public.vsmi_ticks`: immutable tick record with price, timestamp, regime, jump intensity, source, model version, seed epoch commitment, previous hash and integrity hash. Internal variance, regime and jump intensity are stored for model audit but omitted from the public API response. An SQL trigger rejects tick updates and deletes.

Both tables are accessed only by trusted Next.js server code. RLS is enabled with no client policies, table privileges are revoked from `anon` and `authenticated`, and only the Supabase `service_role` can use the write RPCs. Never expose the secret key to browser code. The SQL migration has not yet been applied to the target project; the API must remain disabled until staging validation and production backup/reconciliation are complete.

## Operational behaviour and limitations

The first request initializes a genesis price at the server's current tick boundary through an atomic Supabase RPC. Each request advances at most 100 ticks in one atomic PostgreSQL function. If the engine is more than 100 seconds behind, it reports `caughtUp: false` and subsequent requests continue catch-up. A corrupt state, invalid price, missing secret or failed transaction prevents a healthy feed response. Do not substitute Deriv or legacy demo prices when this endpoint fails.

Tick advancement is request-driven in this first foundation: authenticated feed requests advance the shared server state. It is not yet a continuously running independent market worker, and no tick generation is guaranteed while the endpoint is idle. The endpoint catches up by at most 100 one-second steps per request. Add and validate a dedicated scheduled/always-on market worker before describing the series as continuously published or exposing it as a live terminal market. Repeated requests within the same tick do not rewrite the state row when no new tick is generated.

This is an engine foundation and a read-only pilot feed, not a production market release. The fixed initial parameter set has not yet been calibrated against the documented statistical targets. The HMAC-based pseudorandom construction has not yet received independent cryptographic review. The seed commitment has not yet been paired with a controlled post-epoch reveal process. Hash chaining is tamper-evident evidence only when the chain head and records are independently anchored; PostgreSQL hash fields alone are not an immutable external audit service.

## Release gates before terminal exposure or trading

1. Run reproducible Monte Carlo calibration across independent seeds and long horizons for all five profiles.
2. Report realized volatility, return distributions, tails, drawdown, jump frequency, autocorrelation, variance convergence and discretization bias.
3. Independently review the numerical scheme, RNG/PRF, secret custody, epoch rotation, commitment/reveal lifecycle and hash-chain anchoring.
4. Add operational monitoring, alerting, feed freshness limits, clock checks, kill switch, recovery and incident runbooks.
5. Validate tick history and sequence reconciliation under concurrent requests, cold starts, retries, PostgreSQL contention and downtime.
6. Add a dedicated VSMI chart/market selection path and verify every client label and audit record uses `VARBAN_VSMI`.
7. Build separate VSMI quote, contract acceptance, ledger and settlement paths; do not route VSMI orders through the Deriv quote or settlement adapter.
8. Complete legal, regulatory, compliance, risk and independent production approvals for the target jurisdictions.

Until these gates are complete, keep VSMI out of the existing trade-enabled Derived Terminal catalogue and do not accept demo or real-money contracts against this feed. Existing Deriv instruments and legacy demo simulation retain their current source labels.
