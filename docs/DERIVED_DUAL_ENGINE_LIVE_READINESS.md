# Derived dual-engine integration and production live-trading controls

## Architecture and separation
Derived uses the deterministic synthetic price engine. Automations provides strategy signals, but the existing strategy runner is browser-driven and is not a durable live execution worker. Client-provided signal prices are provenance only; the server determines entry and settlement prices.

## Real-money ledger and lifecycle implemented in this branch
- Real orders use `users/{uid}.balance`; practice orders continue using `demoBalance` and the existing demo ledger.
- Live acceptance is a server-only transaction that debits the real wallet, writes a REAL position, records an immutable stake-debit ledger row, stores an idempotency record, and reserves market/user exposure.
- Settlement and early close are separate transactional paths. They credit real balance at most once using unique settlement ledger rows, update the position, release risk exposure and record audit events.
- Live orders require verified KYC, explicit account permission `tradingPermissions.derivedLiveTrading`, a versioned risk-disclosure acknowledgement, deployment flag, global enablement, and a kill-switch check inside the acceptance transaction. The account opt-in endpoint rechecks the complete global approval gate and supports revocation.
- Risk controls include per-user and per-market open contract/stake/liability caps and daily-loss caps. Conservative defaults apply when the approved control document omits a limit.
- Idempotency is required for live order acceptance. Repeated keys return the original accepted contract rather than charging again.

## Independent production approvals
The server requires evidence-backed, dual-person approvals in `systemControls/derivedLiveTrading.approvals` for:
1. legal
2. regulatory
3. compliance
4. operations
5. risk
6. statistical
7. durableWorker
8. marketModel

Each approval must have `approved: true`, distinct `approvedBy` and `reviewedBy`, `approvedAt`, and an `evidenceRef`. The global document must also set `enabled: true`, `killSwitchActive: false`, reviewed `riskLimits`, a current two-person treasury reconciliation, a healthy worker heartbeat with no dead letters, and a recent independent model validation report. Every model report must contain a per-market/contract/side/digit/duration validation matrix with at least 1,000,000 observations per case, observed win rate within 0.5 percentage points of the quoted probability, and a 95% confidence interval containing the quoted probability. The order-acceptance transaction checks the exact market/contract/side/digit/duration case. Deployment must explicitly set `DERIVED_LIVE_EXECUTION_ENABLED=true`. All conditions are checked server-side. No environment variable or approval document is changed by this PR.

## Remaining release blockers
This branch does not create or validate the approvals themselves, prove that production account funding and reconciliation have passed, or establish legal authorization for synthetic fixed-odds contracts in target jurisdictions. The current Automations engine is still browser-driven; the durableWorker approval must remain outstanding until a server-side strategy worker with leases, retries, idempotency and restart recovery exists. The live contract settlement path now uses a Firestore-backed due queue, expiring worker leases, bounded batches, retry backoff and dead-letter state. Queue completion is committed in the same transaction as settlement or early close. A separate server-side strategy runner now evaluates enabled Derived live automation configurations from server-generated synthetic price history, enqueues signal jobs transactionally, and processes them through a leased queue with retry/idempotency. The browser runner remains DEMO-only. The live strategy runner requires the separate `DERIVED_LIVE_AUTOMATIONS_ENABLED=true` deployment flag, a healthy strategy-worker heartbeat, explicit user live opt-in, and the same per-case model calibration evidence. It intentionally blocks Martingale and stop-loss/take-profit configurations until those risk behaviors have a separately reviewed fixed-duration contract design. The deployment flag is not configured by this PR. No live-money switch should be activated until these conditions are independently evidenced and reviewed.


## Treasury initialization and reconciliation
Before any live order can pass liquidity checks, treasury must provision and reconcile `derivedLiveAccounts/house.balance` in USD. The initial `derivedLiveAccounts/houseLiabilityReserve.balance` and `derivedLiveAccounts/openLiability.balance` must be zero and thereafter are maintained transactionally. The opening journal reserves the incremental payout liability from house bankroll; settlement or early close releases that reserve exactly once. Do not seed the bankroll with customer balances or practice funds. Treasury must reconcile these accounts to independently controlled funding and settlement records before any production approval.


## Durable settlement worker
Live acceptance atomically creates a `derivedLiveSettlementQueue/{contractId}` task with its due time. The minute cron invokes a bounded worker that claims tasks using a random lease token and 90-second expiry. Settlement verifies the lease token and atomically closes the position, writes the ledger, releases reserves and marks the task complete. A crash before settlement leaves an expiring lease; the next worker can reclaim it. Failures use exponential retry backoff, and twelve failed attempts move a task to `DEAD`. Any dead-letter task makes the worker gate degraded. Early close atomically marks the task `CLOSED_EARLY`. Firestore composite indexes are declared in `firestore.indexes.json`.

## Preliminary synthetic-model statistical precheck (not independent approval)

The committed `npm run test:derived:stats` script was run against the exact repository TypeScript price generator and settlement functions in an isolated Vercel sandbox, using a non-production seed, 50,000 consecutive samples per case, 10 configured synthetic markets, durations of 1/5/10/60 ticks, and 95% Wilson confidence intervals.

<text>Observed result: 1,760 market/contract/side/digit/duration cases; 291 cases (16.5%) fell outside the 0.5 percentage-point calibration tolerance. Worst absolute deviation was 19.06 percentage points.</text>

| Outcome | Observed win-rate range | Quoted assumption |
|---|---:|---:|
| Rise | 39.886%–57.576% | 50% |
| Fall | 42.000%–57.474% | 50% |
| Reset Call | 39.886%–69.060% | 50% |
| Reset Put | 42.468%–67.740% | 50% |
| Even | 49.782%–50.250% | 50% |
| Odd | 49.750%–50.218% | 50% |
| Matches (per target digit) | 9.696%–10.418% | 10% |
| Differs (per target digit) | 89.582%–90.304% | 90% |

Over/Under outcomes vary by selected digit, as expected; the script evaluates each digit separately against the canonical probability. The full JSON report is reproducible with `npm run test:derived:stats`.

**Conclusion:** the current model is not calibrated well enough for live-money quotes. Rise/Fall and Reset Call/Put show substantial probability deviations. Reset Call/Put can also both win for the same outcome when the exit price lies between entry and reset prices, so their present 50% assumptions are structurally incorrect. The model is a deterministic multi-scale sinusoidal path generator, not an independently validated stochastic feed.

Do not approve any live contract case based on this precheck. The production gate now requires a separately reviewed per-market/contract/side/digit/duration matrix with at least 1,000,000 observations per case, observed probability within 0.5 percentage points of the quote, and a 95% confidence interval containing the quoted probability. A qualified independent reviewer must reproduce the report from the exact production commit and actual production configuration, assess serial dependence/autocorrelation, and sign the evidence. The emulator fixture is synthetic test data only and is not treasury or regulatory evidence.


## Approval and treasury administration workflow
The protected admin APIs require a valid Firebase admin identity and the existing short-lived Admin PIN session:
- `POST /api/admin/derived-live/approvals`: submit evidence for one of the eight domains, then have a different assigned reviewer approve it. A replacement submission invalidates the previous domain approval while review is pending.
- `POST /api/admin/derived-live/model-validation`: a statistical/model reviewer submits the full per-case calibration matrix; a different assigned reviewer approves it. The endpoint rejects cases with fewer than one million samples, a win-rate deviation above 0.5 percentage points, or a 95% confidence interval that excludes the quoted probability.
- `POST /api/admin/derived-live/treasury`: a treasury maker submits an external bank confirmation and SHA-256 evidence reference; a different assigned treasury checker approves it. This endpoint only initializes the internal house bankroll once, when the house balance, reserves and live audit ledger are empty. It does not initiate a bank transfer or independently authenticate the bank document.
- `GET /api/admin/derived-live/readiness`: shows approval, treasury, worker, model and deployment blockers without exposing evidence references.

Super-admin provisioning is deliberately out-of-band. Each domain reviewer must have a server-managed `derivedLiveApprovers/{uid}` record with `active: true`, `canSubmitDomains` and/or `canApproveDomains`. Treasury makers/checkers need separate `derivedLiveTreasuryApprovers/{uid}` records with `active: true` and the relevant `canSubmit` or `canApprove` permission. Do not allow ordinary admins to edit these role maps. The submitter and reviewer must be different people.

Treasury must transfer the bankroll to the designated external business bank account before submitting evidence. A reviewer must independently verify the bank statement/transfer reference, currency, amount and SHA-256 evidence. The endpoint records the reconciled opening balance; it does not create or move money. Subsequent/periodic reconciliations require a separately designed adjustment journal and cannot use the one-time initialization endpoint.


## Ledger and escrow invariants
- Each accepted live contract has one immutable opening journal in both the user's `derivedRealLedger` subcollection and the global `derivedLiveLedger` collection.
- The per-user `derivedLiveCustomerEscrow/{uid}` aggregate increases by the exact stake on opening and decreases by that stake on settlement or early close.
- The house's available bankroll, segregated incremental liability reserve, and gross open-liability aggregate are updated in the same Firestore transaction as the contract lifecycle.
- Settlement and early-close journal entries are balanced debits/credits. A missing or underfunded customer escrow aggregate, house reserve or open liability causes the transaction to fail closed.
- The one-time treasury initialization endpoint refuses to seed a bankroll if any global journal or live audit event already exists. Later reconciliations need a separately reviewed adjustment journal.
