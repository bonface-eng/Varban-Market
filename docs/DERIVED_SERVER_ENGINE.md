# Server-authoritative synthetic and Derived engine

## Runtime model

- `GET /api/synthetic/ticks` is the source of synthetic prices. It calculates each price from a shared secret, symbol, and absolute tick index. A given symbol/tick therefore resolves to the same price regardless of which account, browser, or Vercel function instance requests it.
- The same endpoint publishes the server-owned volatility, tick interval, and drift configuration. The browser only polls and renders the returned series.
- `GET /api/derived/quote` calculates probability, house edge, gross multiplier, gross payout, and expected value on the server. The ticket displays the returned quote and does not calculate its own payout.
- `POST /api/derived/contracts` validates the contract, obtains the entry price from the shared server feed, calculates the quote, checks shared per-market exposure, and atomically creates the practice contract and debits the account's practice balance.
- `POST /api/derived/contracts/:contractId/close` performs an early close on the server.
- The tick API settles the signed-in user's due contracts as the feed is polled. A Vercel Cron route at `/api/derived/settle` also scans open positions and settles due Derived contracts across accounts every minute, including when an account is not actively viewing the terminal.
- Per-user contract records remain under `users/{uid}/positions`. Shared market exposure is held in `derivedMarketRisk/{symbol}` and updated in the same Firestore transactions as contract creation and settlement.

## Security boundary

Firestore rules keep owner reads but deny browser create/update/delete for records whose `kind` is `DERIVED`. The server uses Firebase Admin SDK credentials to write those records and balance changes. Standard non-Derived practice positions retain their existing rules and flow. Real-money trading remains disabled; this service is practice-only.

## Required Vercel environment

Production must have:
- `FIREBASE_SERVICE_ACCOUNT_JSON`: Firebase service-account JSON for the project's Admin SDK. Keep it encrypted and server-only.
- `SYNTHETIC_ENGINE_SECRET`: high-entropy server-only seed used to make the shared synthetic feed deterministic.
- `CRON_SECRET`: high-entropy bearer secret used by the scheduled settlement route.

The current Vercel project has these three values scoped to Production. Preview and Development do not receive the Firebase service-account or settlement secrets, intentionally. A preview build can validate compilation but cannot execute the privileged order/settlement paths unless those environments are separately provisioned with their own restricted service credentials.

## Operational notes

- The market feed is deterministic and stateless: all accounts see the same price at the same tick. It does not rely on a long-running in-memory worker, which would not be reliable across serverless instances.
- Live users trigger settlement on feed requests; the one-minute cron is a recovery path for inactive accounts, not a sub-second execution loop.
- Global exposure limits are shared per symbol across all users. Account balances and contract histories remain private and account-scoped.
- This is not an external exchange feed. The volatility values describe Varban's internally generated synthetic model.
- Validate the Firestore rules emulator suite and Vercel production build before enabling the new flow for users. Do not enable real-money settlement from this demo engine.
