# Hybrid execution safety foundation

## Current production state

**Live trading remains disabled.** A funded real wallet is not proof that Varban has a production execution venue. The current client trade helper rejects REAL mode, and Firestore rules allow client-created positions only when `isDemo == true`. Do not remove either control until the server-side execution and settlement system is independently verified.

This document defines the safe target architecture for Varban acting as a broker that internally matches eligible opposing client interest and hedges unmatched exposure with external liquidity providers (LPs).

## Selected Varban principal model

The selected standard-market model is now **HOUSE_LIQUIDITY**, not the client-to-client matching plus external-LP hybrid described in the historical sections below. Varban is the principal counterparty for each accepted customer order and uses its own treasury-reconciled pool. Finnhub is only a reference-price feed. Varban applies an audited administrator spread policy to the reference price to construct its own firm bid/ask.

Do not route these standard-market orders through the hybrid LP adapter requirement, do not label a house trade as a client-to-client match, and do not treat the stated USD 1,000,000 ceiling as funded capital. Only the amount verified by treasury and recorded in Neon is available. The new `HOUSE_LIQUIDITY` readiness mode requires a production-verified house execution service, treasury reconciliation, operational Finnhub feed, spread policy, exposure controls, risk engine, ledger, settlement, idempotency, reconciliation, quote validation, kill switch and compliance approval.

See `docs/HOUSE_LIQUIDITY_EXECUTION.md` and `src/app/lib/server/trading/house-liquidity-pricing.ts`. The pure policy functions do not themselves reserve capital or enable live trading.

## Historical hybrid execution flow (not the selected standard-market model)

1. Authenticate the client and accept an idempotent order intent. The browser never chooses the authoritative fill price or writes real balances/positions.
2. Validate instrument status, market session, quote age, price bands, account status, KYC/appropriateness controls, available funds, margin, leverage, concentration and per-account/platform exposure limits.
3. Apply the configured execution policy. Internal matching is allowed only against a live, eligible, opposite-side client order with compatible instrument, quantity, price, time-in-force and account restrictions. Use price-time priority (or a disclosed, consistently applied alternative); never fabricate a counterparty or match against Varban's own house account under the label of client-to-client matching.
4. Hedge residual or unmatched exposure with an approved LP adapter using executable quotes. Persist provider request IDs, quote IDs, acknowledgements, partial fills, rejects, fees and timestamps.
5. Reconcile the client allocation against actual internal counterparties and/or confirmed LP fills. Partial fills remain partial. Reject or cancel the remainder on timeout, stale quote, provider outage, price slippage breach or risk-limit breach. Never silently fall back to demo prices.
6. Commit position, cash/margin movements and immutable ledger entries atomically on the trusted server. Enforce idempotency and unique execution references. A retry must not duplicate a fill, debit, credit, refund or hedge.
7. Continuously reconcile client executions, internal match records, LP statements and the general ledger. Unmatched breaks trigger alerts and a trading kill switch.

## Non-negotiable controls

- **Fail closed:** no live execution unless every readiness gate in `execution-readiness.ts` is true and production configuration is explicitly approved.
- **Kill switch:** global, instrument, LP and account-level controls; switching off blocks new risk while allowing safe cancellation/close workflows.
- **No synthetic execution:** no fill based only on a browser quote, chart tick, timer, client callback or optimistic UI state.
- **No client ledger writes:** real balances, positions, orders, executions, margin and P&L are server-owned.
- **Atomic/idempotent accounting:** append-only execution and ledger records, deterministic references, transactionally enforced balance and exposure checks.
- **Internal match integrity:** preserve both client order IDs, allocation quantities, price, matching rule/version and timestamps. Prevent self-trading, duplicate allocation, wash trading and prohibited account relationships.
- **LP controls:** approved provider allowlist, authenticated transport, quote freshness, provider-specific limits, timeout/circuit breaker, partial-fill handling, and signed/verified execution reports where supported.
- **Price and risk controls:** independent price validation, maximum deviation, spread bounds, market-hours checks, margin checks, exposure caps, negative-balance protection and pre-trade/post-trade surveillance.
- **Operational controls:** immutable audit trail, alerting, reconciliation queues, incident runbooks, restricted operator access and tested recovery.
- **Client disclosure:** disclose when orders may be internally matched, how execution priority and pricing work, how unmatched quantities are hedged, and material conflicts/fees. Obtain appropriate legal/compliance approval before launch.

## Readiness gates

`evaluateExecutionReadiness` is a pure fail-closed policy check. It is not an execution engine and must not be treated as proof that an LP is connected. Each gate must be backed by deployed, tested infrastructure and operational evidence. A configuration flag alone is insufficient.

The current app now contains a deterministic internal matching planner with price-time ordering and self-trade rejection tests. It is still a planning primitive: it is not transactionally connected to a persisted order book, does not reserve counterparties or settle allocations, and is not evidence of a production matching service. The repository still has no concrete verified LP adapter or independently reconciled real-trade ledger. Therefore **this change does not enable live trading**.

## Required evidence before enabling

- Named LPs, signed agreements, approved instruments and production credentials held only in secret storage.
- End-to-end tests against each LP's certification/UAT environment, then controlled production verification.
- Internal matching tests for partial fills, simultaneous orders, self-trade prevention, price-time priority, cancel/replace races and duplicate messages.
- Failure tests for stale prices, LP timeouts, rejects, disconnects, partial fills, duplicate callbacks, worker restarts and reconciliation breaks.
- Independent risk limits, kill-switch drills, ledger reconciliation and finance sign-off.
- Legal/compliance sign-off for the jurisdictions and products served, including required broker/dealer authorisations and client disclosures.

Until all evidence exists, keep REAL mode blocked and DEMO mode isolated.


## Engineering hardening in the execution-controls branch

The branch adds the following code-level protections and regression tests:

- Pure internal match planning with price-time ordering, partial allocation planning, and self-owner/shared-account self-trade rejection. It deliberately does not publish fills or move money.
- Risk validation rejects corrupt or negative exposure counters and malformed instrument/risk limits instead of treating them as zero.
- Executable quotes are rejected when the spread is wider than the hard-coded 2% sanity ceiling, in addition to existing symbol, timestamp, bid/ask and quote-ID checks.
- New-order processing re-reads the authoritative execution control and market halt state immediately before the external venue submission, closing the reservation-to-submit kill-switch race.
- Provider execution IDs are mapped to deterministic global execution-record IDs and checked in the same Firestore transaction that commits an opening or closing position, preventing the same provider execution from being booked against two intents.
- Definitive no-fill releases are distinguished from ambiguous post-submit outcomes so a completed refund is not misreported as an unresolved venue execution.

These are implementation and unit-test improvements, not production certification. The internal order-book persistence/settlement path, independent quote source, production LP adapter, live reconciliation worker and production kill-switch drill remain open.
