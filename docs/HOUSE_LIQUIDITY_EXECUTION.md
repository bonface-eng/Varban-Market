# Varban house-liquidity execution design

## Confirmed execution model

Varban acts as principal and executes eligible customer Forex and Crypto orders against its own house-liquidity pool. Finnhub supplies reference market prices only. It is not an LP, counterparty, order router, clearing venue or source of guaranteed fills.

Varban constructs a firm two-sided quote by applying an administrator-approved spread policy to a fresh Finnhub reference price:

- reference price and provider event timestamp are retained;
- spread is expressed in basis points and versioned;
- bid and ask are generated symmetrically around the reference price;
- customer BUY orders use Varban ask; customer SELL orders use Varban bid;
- the exact quote ID and spread-policy version are persisted with the accepted order;
- stale, malformed, crossed or missing reference data fails closed.

## House pool controls

The stated pool ceiling is USD 1,000,000. This is a ceiling, not an initialized balance and not proof of available funds. Only treasury-reconciled capital may be counted. The order path must atomically reserve liquidity and update exposure in Neon. It must enforce:

- platform gross exposure cap;
- per-instrument concentration cap;
- maximum single-order notional;
- available pool less existing exposure and reservations;
- current treasury reconciliation age;
- per-user margin, leverage, stop-loss and daily-loss controls.

Customer-to-customer matching is not implied by this model. Each accepted order is a principal trade against Varban and creates house exposure. Do not net opposing customers or describe the house as an external LP.

## Finnhub data handling and commercial authorization

Varban has confirmed that it holds a Finnhub Enterprise agreement. This removes the previously identified plan-selection blocker for implementation planning.

The agreement itself has not been independently inspected in this repository workflow. Before the production readiness flag is set, retain the executed agreement/order form and any relevant product, market, display, redistribution and derived-data permissions in Varban's restricted compliance evidence store. Record an evidence reference, SHA-256 digest, reviewer identity and review date in the approval record. Do not place contract files or credentials in Git.

Finnhub Enterprise commercial rights do not make Finnhub ticks executable quotes. Finnhub remains a reference-price source only. See the Finnhub [Forex pricing](https://api.finnhub.io/pricing-forex-api), [Crypto pricing](https://api.finnhub.io/pricing-crypto-api) and [Enterprise pricing](https://api.finnhub.io/pricing-startups-and-enterprise) pages for plan context.

The Finnhub WebSocket trade stream provides last-trade prices with a source timestamp. It is suitable as a reference tick only where the instrument/exchange actually emits updates and the configured agreement entitles Varban to the feed. The provider documentation warns that some Forex symbols/brokers do not stream; Forex candles and All Rates are alternative reference-data endpoints, but a candle close or untimestamped rate must not be represented as a three-second executable quote.

A durable market-data worker must maintain the Finnhub connection, reconnect with backoff, validate subscriptions/symbol mappings, timestamp every provider event, and publish a short-lived reference tick to the order service. A serverless request must not pretend to be a persistent WebSocket consumer. If no fresh event exists, live order acceptance is blocked.

## Implementation status and release restrictions

The pure pricing and capacity rules live in `house-liquidity-pricing.ts`. They are policy functions only: they do not persist quotes, reserve funds, settle trades, or authorize live execution.

Still required before production:
1. durable Finnhub feed worker and monitored tick cache;
2. administrator-only spread configuration with audit/version history;
3. Neon schema and atomic transactions for quotes, orders, reservations, positions, house exposure and double-entry ledger;
4. principal execution service, idempotency, close/stop-out worker and recovery;
5. independent treasury reconciliation for the USD 1m ceiling;
6. end-to-end concurrency, stale-feed, gap, disconnect, duplicate and settlement tests;
7. operational, legal and compliance approval.

Firebase Authentication remains the identity provider. Do not migrate live balances or enable real-money execution as part of this foundation. Keep all live gates closed until the Neon execution path and financial controls are production-verified.
