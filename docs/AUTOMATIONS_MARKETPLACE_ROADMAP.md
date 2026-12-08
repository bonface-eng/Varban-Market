# Varban Markets — Automations Marketplace Roadmap

**Product name:** Automations  
**Primary route:** `/client/automations`  
**Compatibility routes:** `/client/bots` and `/bots`  
**Trading surfaces:** Markets Terminal (`/client/terminal`) and Derived Terminal (`/client/derived-terminal`)

## Product objective

Replace the display-only Bot Marketplace with a strategy marketplace and lifecycle workspace. A trader should be able to discover a strategy, configure it, save and edit it, enable or pause it, see its current state, and inspect an auditable history of signals and order attempts.

The two terminals must use their existing execution systems. Automation code must not create a parallel order ledger or bypass the terminal's validation, balance, account-mode, or server-side controls.

## Current implementation in this branch

- Renamed the user-facing feature to **Automations** in navigation and both legacy routes.
- Added 24 strategy templates, replacing the previous four static bot cards. Templates cover trend, momentum, reversal, breakout, volatility and risk-oriented strategies.
- Added a strategy catalogue with search, category filters, terminal compatibility labels and a configuration editor.
- Added user-level automation creation, editing, pause/resume, duplication and deletion.
- Added per-automation market, symbol, stake, maximum stake, daily run cap, cooldown and signal-evaluation interval.
- Added an execution-history view and per-automation last-run status.
- Added persistent global settings for the automation master switch, cross-page browser background runner toggle, stake cap, daily run cap, cooldown and browser-notification preferences.
- Added a deterministic OHLC backtest panel for standard-market automations, with spread, slippage, fee, stop-loss, take-profit and optional capped martingale simulation. The data provider is explicitly disclosed; TradingView symbol mapping is a chart reference and is not misrepresented as a TradingView data API.
- Connected a browser-driven demo runner to both trading pages. It uses the existing `placeTrade` path on the Markets Terminal and `useDerivedLedger().place` on the Derived Terminal.
- Stores automation definitions, settings and run records in the existing owner-scoped `users/{uid}/bots` Firestore subcollection, which is covered by the current owner-only Firestore rule.
- Real-money execution remains disabled. The existing trading code blocks client-side real-money placement; this implementation does not bypass that control.

## Strategy library (24 templates)

1. SMA Crossover
2. EMA Crossover
3. Trend Rider
4. Moving Average Pullback
5. EMA + RSI Confirmation
6. 3-Period Momentum
7. 10-Period Momentum
8. RSI Momentum
9. MACD Pulse
10. Stochastic Turn
11. RSI Reversal
12. Bollinger Return
13. Mean Reversion Z-Score
14. Range Fade
15. 20-Period Breakout
16. Donchian Breakout
17. Range Expansion
18. Inside Range Break
19. Bollinger Breakout
20. Volatility Surge
21. Quiet Market Filter
22. Volatility-Filtered Trend
23. Average Price Bias (Markets Terminal)
24. Synthetic Price Watch (Derived Terminal)

These are rule-based signal templates, not claims of verified profitability. The strategy labels describe the implemented signal logic; they do not imply independently backtested results.

## Data model

The first iteration uses the existing owner-scoped collection to avoid an unreviewed Firestore rules migration:

- `users/{uid}/bots/{automationId}`: `recordType: "automation"`, template and strategy IDs, enabled/status, market type, symbol, risk limits, evaluation interval, timestamps and last-run fields.
- `users/{uid}/bots/settings`: `recordType: "settings"`, global enable switch, maximum stake, daily execution limit, cooldown, notification preferences and demo-only guard.
- `users/{uid}/bots/run_{automationId}_{timestamp}`: `recordType: "run"`, signal, market, stake, submitted price, order reference, result status, message and timestamp.

A later migration should separate these into `automations`, `automation_runs` and `automation_settings` subcollections, add retention policies and enforce immutable run history. Update Firestore rules and rules tests in the same migration.

## Runtime and safety boundaries

### Current demo runner

- Runs only while the trader is signed in, has selected **DEMO** mode, and has the matching terminal open on the configured instrument.
- Uses the live price observations already delivered to that terminal. The configured interval throttles evaluation; it is not a promise of candle-based one-minute/five-minute OHLC data.
- Evaluates a signal, applies the per-automation cooldown, daily run limit, instrument minimum stake and global/per-automation stake caps, then calls the terminal's existing demo execution function.
- Prevents repeat execution on every tick for the same uninterrupted signal and records successful and failed attempts.
- Does not run in the background when the browser or terminal is closed. The current runtime is not a server scheduler. A new per-user background toggle mounts a client-layout runner that survives client route navigation, but it still stops when the browser closes, the tab is suspended or authentication expires.
- The Derived Terminal's existing ledger is demo-only. The runner respects that restriction.

### Required before any real-money automation

Real-money automation must be a separate server-side project, not a client-side toggle. It requires:

1. A trusted authenticated order-execution service that validates Firebase identity and account ownership.
2. Server-side account-mode and KYC/eligibility checks.
3. A risk service that checks available balance, instrument minimum/maximum stake, exposure, leverage, stop-loss limits and per-account daily loss caps.
4. A durable queue/scheduler so strategies continue only when intended and survive browser closure.
5. Idempotency keys and distributed locks to prevent duplicate orders on retries or concurrent workers.
6. Trusted market data, timestamp/sequence validation and stale-price rejection.
7. A global kill switch, per-user pause, per-automation pause and automatic circuit breakers.
8. Immutable audit records, reconciliation against the authoritative order ledger, alerting and operational dashboards.
9. A separate demo and production test matrix, security review and explicit product/legal approval.

Do not enable real-money execution until every item above has passed review.

## Delivery roadmap

### Phase 1 — Foundation and marketplace (implemented in this branch)
- Rename and retain old routes for backwards compatibility.
- Replace static bot cards with 24 strategy templates.
- Add search, category and terminal filters.
- Add a responsive workspace with Marketplace, My Automations, Execution History and Settings tabs.

### Phase 2 — Automation lifecycle (implemented in this branch)
- Create and edit a saved automation.
- Pause/resume, duplicate and delete.
- Persist market, symbol, stake and execution limits.
- Show enabled/paused state and latest execution result.
- Preserve execution history when an automation is deleted.

### Phase 3 — Terminal integration (demo scope implemented; validation required)
- Connect standard-market signals to the existing Markets Terminal demo trade path.
- Connect synthetic-market signals to the existing Derived Terminal demo contract path.
- Keep each automation bound to its selected instrument and terminal.
- Validate balance, minimum stake, daily limits, cooldown and duplicate prevention.
- Verify that switching to REAL mode prevents all automation orders.

### Phase 4 — Reliability and quality (next)
- Add automated unit tests for all 24 signal evaluators and the backtest simulator using deterministic price fixtures.
- Add Firestore rules tests for owner isolation and automation record access.
- Add integration tests for demo order submission in each terminal.
- Add stale-price detection, stronger idempotency, recovery after refresh and a bounded history retention policy.
- Add richer status states: waiting for market, warming up, active, paused, risk-limited, execution failed and disconnected.
- Add filters/export for history and per-automation performance summaries based only on actual saved runs.
- Add explicit user-visible warnings when the configured instrument is not the active terminal instrument.

### Phase 5 — Strategy quality and backtesting (initial standard-market simulator implemented; advanced validation next)
- Expand historical candle ingestion with date-range selection, pagination, source, timeframe and data-quality metadata.
- Add latency-aware fill simulation, out-of-sample and walk-forward testing, benchmark comparison and richer equity analytics.
- Add synthetic-market historical tick storage before claiming Derived Terminal backtest coverage.
- Version strategy definitions so edits do not rewrite the meaning of historical runs.
- Never present simulated or backtested performance as guaranteed future results.

### Phase 6 — Server-side demo automation
- Move evaluation to durable server workers and scheduled jobs.
- Add per-user queues, locking, idempotency, retries and dead-letter handling.
- Reuse the same validated demo order services as the terminal.
- Add admin telemetry for queue depth, worker health, latency and failed jobs.

### Phase 7 — Real-money automation (separate approval gate)
- Design a trusted execution API and risk engine.
- Add account permissions, explicit opt-in, order limits and emergency stop.
- Complete independent security, operational and regulatory reviews before release.

## Acceptance checklist

- [ ] A user can discover and configure each supported strategy.
- [ ] An automation can be edited without losing its identity or run history.
- [ ] Pause/resume takes effect in both terminals.
- [ ] An automation only runs for its configured market and symbol.
- [ ] The Markets Terminal runner submits through the existing demo trade engine.
- [ ] The Derived Terminal runner submits through the existing demo ledger.
- [ ] REAL mode never submits an automation order.
- [ ] Stake, instrument, cooldown and daily limits are enforced at execution time.
- [ ] Every attempt records signal, market, timestamp, stake, status and result message.
- [ ] Settings persist after reload and notification controls match actual browser permission.
- [ ] Firestore owner isolation is covered by automated rules tests.
- [ ] Vercel production build and preview smoke tests pass before merge.
