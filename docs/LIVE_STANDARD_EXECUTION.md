# Real-money trading: Forex / Crypto (standard markets) and Derived

Real-money trading is wired end to end but **fails closed**. Nothing here lets a customer
trade real money until an operator completes every gate below. No gate or flag was loosened.

## Flow (standard markets)
1. Browser (`ExecutionTicket`, desktop and mobile) -> `POST /api/trade/live/orders` with an `Idempotency-Key`.
2. Server transaction reserves the stake into escrow and records an intent (`SUBMITTING`).
3. The registered venue returns an executable quote and fills ONE fill-or-kill bracket order (entry + stop loss).
4. Server transaction commits the fill (position at `users/{uid}/positions/{intentId}`, `isDemo:false`) or releases the margin on a definitive rejection.
5. Ambiguous outcomes become `UNRESOLVED`: margin stays reserved and an exception is raised for reconciliation. Customers are told not to resubmit.
Closing: `POST /api/trade/live/orders/{id}/close` (allowed even with the kill switch on, because it reduces risk).

## Rules enforced on the server
MARKET spot only; mandatory stop loss whose loss at the worst accepted fill cannot exceed the margin; slippage bound;
default limits (stake 1-100, 5 open positions, daily loss 100, leverage 5, slippage 0.5%, quote age 3s, venue timeout 8s)
with hard ceilings operators cannot exceed; KYC verified; versioned risk-disclosure opt-in; balanced double-entry journals.
The browser never writes live balances, positions or ledgers (Firestore rules deny it).

## Gates (all must be true)
- `STANDARD_LIVE_EXECUTION_ENABLED` and `DERIVED_LIVE_EXECUTION_ENABLED` env flags for the market.
- `systemControls/execution` (standard) / `systemControls/derivedLiveTrading` (derived): enabled, kill switch off,
  required independent approvals and `requiredDisclosureVersion` present.
- `EXECUTION_VENUE` names a **registered, reviewed** adapter (`registerExecutionVenue`). **No adapter ships in this repo**,
  so standard live orders return `LIVE_UNAVAILABLE` until one is added.
- Derived additionally needs treasury reconciliation, a healthy settlement worker and statistical model validation.

## Venue contract (`execution-venue.ts`)
Fill-or-kill; atomic bracket (entry + stop) or the fill is held for reconciliation; `clientOrderId` is idempotent;
quotes are executable and timestamped, never synthesised from a chart feed.

## Known gaps before go-live
- No concrete venue adapter and no reconciliation / stop-out worker: a venue-side stop-out leaves the position "Open"
  until reconciliation exists, and `UNRESOLVED` intents need manual resolution.
- No live automation, pending (limit/stop) orders or timed contracts on standard markets.
- Firestore rules tests for the new collections need the emulator (not runnable in the authoring sandbox); run `npm run test:rules` in CI.


## Additional hardening added on the execution-controls branch

- The live order path re-reads the global execution control and market halt immediately before venue submission. If the kill switch or halt changed after margin reservation, the request is rejected and the reservation is released.
- Provider execution IDs are globally deduplicated using deterministic record keys within the same database transaction that writes the position and execution journal.
- Definitive quote/price/provider rejections are kept distinct from ambiguous outcomes; only genuinely ambiguous post-submit outcomes enter the unresolved reconciliation path.
- Risk input validation rejects invalid persisted risk counters and malformed limit configuration. Executable quote checks reject spreads wider than 2%.

## Selected standard-market execution model: Varban house liquidity

Varban has selected the `HOUSE_LIQUIDITY` principal model. Finnhub is the reference-price provider; Varban itself generates the firm bid/ask using administrator-configured, versioned spreads and acts as counterparty against its own treasury-reconciled house pool. The USD 1,000,000 figure is a maximum stated pool ceiling, not a seeded balance or verified available capital.

- Finnhub trade WebSocket ticks are reference last-trade prices, not executable bid/ask quotes. Only source-timestamped, correctly mapped, fresh events may be used.
- Finnhub documentation notes that some Forex broker symbols do not stream. A candle close or untimestamped exchange rate is not a substitute for a fresh tick in the 3-second live quote path.
- The server chooses ask for customer BUY and bid for customer SELL. The exact Finnhub event, Varban quote ID, spread-policy version and timestamps must be immutable execution evidence.
- House gross exposure, instrument concentration, single-order size, existing reservations and verified available capital must be checked and reserved atomically in Neon.
- A durable Finnhub feed worker, administrator spread-policy UI/API with audit trail, Neon principal-order/ledger schema, atomic reservation and settlement path, stop-out/reconciliation worker, concurrency tests and independent treasury reconciliation remain to be completed.
- Finnhub Basic/Standard plans are currently described as Personal Use; written commercial-use rights for customer-facing trading prices must be confirmed (typically via an Enterprise agreement) before live use.

The repository now contains pure house quote and capacity policy functions and a fail-closed `HOUSE_LIQUIDITY` readiness mode. These do not register an execution venue, persist a quote, reserve funds, settle an order or enable real-money trading. Firebase Authentication remains in place; persistent trading state must move to Neon before the execution service is production-ready. Keep all real-money gates closed.
