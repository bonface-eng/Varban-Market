# Varban Markets — financial function inventory and ledger control

**Scope:** source-level inventory of all financial operations on `main`. This is a code map, not a claim that production providers, credentials, Firebase rules, cron schedules, or live balances have been verified. Real-money trading and payout release remain fail-closed until runtime evidence is attached.

## Status vocabulary

- `IMPLEMENTED_AND_VERIFIED`: code and repeatable integration evidence both exist.
- `IMPLEMENTED_NOT_VERIFIED`: source implementation exists; production/runtime proof is absent.
- `PARTIALLY_IMPLEMENTED`: some stages exist but the complete financial lifecycle does not.
- `UI_ONLY`: interface exists without an authoritative server-side financial operation.
- `MISSING`: no implementation was found in the audited source tree.
- `BLOCKED_BY_EXTERNAL_APPROVAL`: implementation depends on provider, legal, regulatory, treasury or other external approval.

No item in this inventory is marked production-verified merely because a route or test exists.

## Phase 1 — financial function register

| Domain / function | Source of truth in code | Current status | Evidence / remaining work |
|---|---|---|---|
| M-Pesa STK deposit initiation | `api/payments/mpesa/stk-push` | IMPLEMENTED_NOT_VERIFIED | Authenticated initiation, idempotency, payment intent and pending lock. Verify production Daraja credentials and callback reachability. |
| M-Pesa deposit confirmation | `lib/server/mpesa-settlement.ts`, callback/status routes | IMPLEMENTED_NOT_VERIFIED | Server queries Safaricom before credit; atomic wallet update. Verify live low-value payment and replay/outage cases. |
| M-Pesa C2B collection | C2B validation/confirmation routes | PARTIALLY_IMPLEMENTED | Callback stored as unverified evidence; no wallet credit path. Needs verified receipt-to-user matching and reconciliation workflow. |
| M-Pesa B2C withdrawal request | `api/client/withdrawals` | IMPLEMENTED_NOT_VERIFIED | Atomic wallet reservation/debit and transaction creation. Provider dispatch/callback lifecycle requires live certification and full reconciliation. |
| M-Pesa B2C dispatch | admin dispatch, automatic-withdrawals, B2C result/timeout | IMPLEMENTED_NOT_VERIFIED | Admin and cron dispatch, callback capability tokens, timeout/mismatch hold. Verify exactly-once payout and refund/reversal evidence. |
| Airtel Money | `api/payments/airtel/ussd-push` | BLOCKED_BY_EXTERNAL_APPROVAL | Explicit 503; no payment prompt is initiated. Signed/verified callback, settlement and reconciliation are absent. |
| Paystack card deposit | `PaystackDepositForm.tsx` | BLOCKED_BY_EXTERNAL_APPROVAL | UI explicitly paused; trusted server initiation, provider verification and settlement not enabled. |
| Crypto deposit | admin transaction review | PARTIALLY_IMPLEMENTED | Manual approval path checks transaction hash and updates wallet; independent chain confirmation, confirmations/finality, custody evidence and full ledger posting need verification. |
| Crypto withdrawal | admin transaction review | PARTIALLY_IMPLEMENTED | Admin decision/refund path exists; custody signing, broadcast, confirmation and reconciliation are not established. |
| Standard terminal order placement | trading client and market routes | PARTIALLY_IMPLEMENTED | Demo/client functionality exists; no verified production broker/LP execution adapter or execution report lifecycle. |
| Standard trade debit/fill/close | positions and trading helpers | MISSING for production real-money | No complete authoritative real-money order/fill/settlement path verified. Must remain disabled. |
| Derived demo contracts | `derived-service.ts`, demo routes | IMPLEMENTED_NOT_VERIFIED | Server demo settlement exists; confirm demo-only isolation and UI/ledger reconciliation. |
| Derived live contract acceptance | `derived-live-execution.ts`, live route | IMPLEMENTED_NOT_VERIFIED | Atomic debit, escrow, house reserve, risk checks, idempotency and queue creation. Eight-domain approval, treasury and model gates block release. |
| Derived live settlement / early close | `derived-live-execution.ts`, settle and close routes | IMPLEMENTED_NOT_VERIFIED | Durable queue and transactional close paths exist. Need emulator concurrency/retry/lease-expiry and production worker evidence. |
| Derived live automation | derived automation worker and live contract route | PARTIALLY_IMPLEMENTED | Durable worker gate and entitlement checks exist; production worker heartbeat, strategy execution and dead-letter evidence remain required. |
| Automation purchase | `api/client/automations/purchase` | IMPLEMENTED_NOT_VERIFIED | Atomic wallet debit and entitlement creation; unified journal posting is added by Phase 2. Verify entitlement revocation/refund and retries. |
| Referral attribution / commissions | `api/referrals` and registration flows | PARTIALLY_IMPLEMENTED | Referral reporting exists; no verified server-side commission accrual, payout, clawback or accounting workflow found. |
| VPS purchase / recurring billing | VPS client pages and related services | PARTIALLY_IMPLEMENTED | UI/service footprint exists; authoritative wallet debit, provisioning idempotency, renewals, cancellation and refund lifecycle need a dedicated audit. |
| Exchange / conversion | exchange UI and related routes | PARTIALLY_IMPLEMENTED | No complete independently reconciled wallet-to-wallet conversion ledger found in audited server routes. |
| Admin transaction review | `api/admin/transactions/review` | IMPLEMENTED_NOT_VERIFIED | Maker/checker and atomicity must be verified in the underlying REST helper; manual crypto evidence is not equivalent to provider verification. |
| Financial audit trail | transaction subcollections, Derived ledgers, admin logs | PARTIALLY_IMPLEMENTED | Multiple ledger formats exist. Phase 2 adds a common immutable journal for selected wallet operations; legacy and Derived entries still need reconciliation. |
| Treasury funding / house bankroll | Derived admin treasury workflow | IMPLEMENTED_NOT_VERIFIED | Evidence and independent review gates exist; code does not itself move money or authenticate bank evidence. |
| Finance reconciliation / exception queue | existing admin finance and PR #139 work | PARTIALLY_IMPLEMENTED | PR #139 is open and stacked on an unmerged base; its Neon finance foundation is not part of `main`. Do not assume its migration/audit is deployed. |

## API and worker inventory

| Surface | Routes / workers | Financial responsibility |
|---|---|---|
| Deposits | `/api/payments/mpesa/stk-push`, `/callback`, `/status`, `/api/payments/c2b/validation`, `/confirmation`, Airtel USSD | Initiation, provider confirmation, receipt evidence and wallet credit |
| Withdrawals | `/api/client/withdrawals`, `/api/admin/withdrawals/dispatch`, `/api/client/withdrawals/dispatch`, `/api/cron/withdrawals/auto-dispatch`, `/api/payments/b2c/result`, `/timeout` | Reserve/debit, dispatch, callback, refund and reconciliation |
| Trading | `/api/derived/contracts`, `/api/derived/live/contracts`, `/api/derived/live/contracts/[contractId]/close`, `/api/derived/settle`, `/api/derived/quote`, `/api/market-data`, `/api/synthetic/ticks` | Demo/live contracts, quotes, settlement and market inputs |
| Finance/admin | `/api/admin/transactions/review`, `/api/admin/derived-live/treasury`, `/approvals`, `/model-validation`, `/readiness` | Review, treasury and live-money governance |
| Other wallet debits | `/api/client/automations/purchase` | Automation entitlement purchase |
| Reporting | `/api/referrals`, client wallet and transaction pages | Display/reporting; not an accounting authority |

## Data ownership rules

- `users/{uid}.balance` is the current legacy wallet projection, not a standalone source of truth.
- `users/{uid}/transactions/{id}` is the customer-facing transaction lifecycle record.
- `financialLedger/{postingId}` is the common immutable double-entry journal introduced by Phase 2.
- `users/{uid}/derivedRealLedger/{id}` and `derivedLiveLedger/{id}` are existing Derived-specific journal collections. They are not yet fully unified with `financialLedger`.
- Demo balances, demo positions and browser storage must never be used to authorize real-money operations.
- Client SDK writes to real balances, real positions, transaction records or financial journal postings are prohibited.

## Phase 2 — authoritative wallet ledger

### Posting model

All amounts are represented as integer USD cents. Every posted journal must have at least two lines, non-negative integer debit/credit values, exactly one non-zero side per line, and equal debit/credit totals equal to the transaction amount. Journal IDs are deterministic from user, transaction and event so retries cannot create a second posting.

| Business event | Debit | Credit | Wallet effect |
|---|---|---|---|
| Confirmed deposit | provider_clearing | customer_wallet_liability | Increase available wallet only after provider verification |
| Withdrawal reserved | customer_wallet_liability | withdrawal_payable | Decrease available wallet and create payable |
| Successful payout after independent B2C transaction-status query | withdrawal_payable | provider_cash | Clear payable only after provider verification |
| Failed payout refund after independent B2C transaction-status query | withdrawal_payable | customer_wallet_liability | Restore available wallet exactly once |
| Automation purchase | customer_wallet_liability | automation_revenue | Debit wallet and grant entitlement atomically |
| Derived contract open/settle | Existing Derived escrow/house accounts | Existing Derived escrow/house accounts | Existing specialised journal remains separately mapped pending unified-ledger migration |

### Implementation delivered in this branch

- Added `wallet-ledger-core.ts`: pure integer-cent conversion and balanced journal validation.
- Added `wallet-ledger.ts`: server-only helper that creates a deterministic immutable journal document inside the caller's existing Firestore transaction.
- Wired the journal into the same atomic Firestore transaction for M-Pesa STK-confirmed deposits, M-Pesa B2C withdrawal reservations, and wallet-funded automation purchases. B2C callbacks now remain reconciliation evidence only; they do not mark payouts paid or refund wallets until an independent provider-status query is implemented. Unit tests cover integer-cent conversion, balanced postings, malformed lines, unsupported currencies and imbalance rejection.

### Known gaps / release blockers

1. B2C result callbacks do not finalize success or failure. Implement Safaricom transaction-status query and only then post payout-clearance/refund journal entries; callback payloads alone must never settle a payable.
2. Admin crypto review still uses the Firestore REST helper and needs a matching journal posting in the same atomic REST commit. Do not treat manual transaction-hash review as provider-confirmed funding.
3. Derived has balanced but separate journals; reconcile and migrate its events into the common schema before claiming a single ledger.
4. Legacy transactions and balances require a read-only opening-balance reconciliation; do not synthesize historical entries or mutate customer balances during migration.
5. Add a scheduled reconciliation job comparing wallet projections, journal sums, provider receipts, withdrawal payables and Derived escrow/house reserves; exceptions must freeze affected money movement.
6. Add emulator integration tests for deposit, withdrawal reservation/refund, payout callback replay, concurrent wallet debits and automation purchase idempotency.
7. Enforce append-only journal access in deployed Firestore rules and privileged server workflows. The default-deny client rules must remain in place. The new collection is server-written through Admin SDK and has no client write route.
8. Do not turn on live standard trading, Derived trading, Airtel, Paystack or crypto flows as part of this change.

## Operational acceptance checklist

- [ ] All production wallet mutations emit a journal posting in the same atomic transaction.
- [ ] Every journal is balanced in integer cents and has a deterministic idempotency key.
- [ ] Wallet projection equals opening balance plus posted journal credits minus debits for each user/currency.
- [ ] Provider collections and payouts reconcile to independent provider statements and receipts.
- [ ] Unmatched, duplicated, missing or reversed entries create finance exceptions and block the affected flow.
- [ ] Journal records are append-only to clients and ordinary administrators.
- [ ] Emulator tests cover concurrency, retries, callback replay, provider timeout and crash recovery.
- [ ] Production reconciliation has been run and independently reviewed before any live-money release.

## Safety boundary

This work does not enable live trading, release withdrawals, activate payment providers, migrate customer data, or change production balances. It establishes inventory and journal foundations only.
