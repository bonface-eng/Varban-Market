# Varban Global IBC — company trading demonstration

## Purpose

This runbook defines the company-operated demonstration for Varban Markets. The legal entity is **Varban Global IBC**. Existing Firebase administrator accounts are the human operators; they are not, by that fact alone, the owner of the demonstration capital or the trading account.

The demonstration must distinguish three things in every screen and report:

- **Company identity:** Varban Global IBC.
- **Operator identity:** the authenticated administrator who performed an action (with Admin PIN verification).
- **Capital/account identity:** a separately provisioned and verified company-owned account. Never treat an administrator's personal wallet as company treasury.

## Readiness endpoint

Authenticated administrators with a valid short-lived Admin PIN session can read:

`GET /api/admin/company-demo/readiness`

The endpoint is deliberately read-only. It reports the company-account provisioning state, whether company operator mapping exists, and independent readiness blockers for standard markets and Derived. It does not create company records, grant permissions, change deployment flags, fund balances, opt users in, or submit orders. Responses are non-cacheable.

The Firestore document `companyAccounts/varban-global-ibc` is an out-of-band provisioned record. Its existence alone is not proof of legal ownership, bank funding, or venue approval. The record should only be created after company identity and account-control evidence are verified. Its `adminOperatorUids` list must contain only specifically authorised administrators.

## What is currently implemented

- Standard live spot order orchestration reserves customer margin, uses an idempotent fill-or-kill venue request, records immutable execution/ledger evidence, and holds ambiguous outcomes for reconciliation.
- Standard live execution remains unavailable until a reviewed venue adapter is registered and the execution-readiness, compliance, reconciliation and deployment gates pass.
- Derived real-money contracts have server-side debit, escrow, settlement queue, settlement/early-close ledger and evidence-backed approval gates.
- Derived requires eight independent approvals, reconciled company/house treasury, a healthy durable settlement worker and independent per-case model validation.

## Current blockers that must remain visible

1. **Standard markets:** this repository currently has no registered production execution venue adapter. The execution readiness contract also requires independently verified liquidity-provider, matching/risk, ledger, atomic settlement, idempotency, reconciliation, quote-validation, kill-switch and compliance controls.
2. **Derived:** the committed statistical precheck found 291 of 1,760 cases outside the 0.5 percentage-point calibration tolerance, with a worst deviation of 19.06 percentage points. This is not acceptable evidence for real-money quotes. Do not approve or activate those cases on the basis of the precheck.
3. **Company capital:** a company-owned account and external funding must be verified independently. The Derived treasury initialization endpoint records a reviewed reconciliation; it does not transfer money or authenticate a bank statement.
4. **Operations:** no live demonstration should begin while any required settlement/reconciliation worker is unhealthy, stale, or has dead letters.

## Demonstration sequence

1. Verify Varban Global IBC's legal identity and the company's ownership/control of the nominated trading and bank accounts outside the application.
2. Provision the company account through a controlled server-side process. Store only the verified company account reference, currency, status and explicitly authorised admin operator UIDs. Do not store bank credentials or payment secrets in Firestore.
3. Assign named administrators as operators using least privilege. Require Firebase administrator verification and the existing Admin PIN session for all company-demo administration. Log actor UID, action, target account, timestamp, request ID and outcome.
4. Verify the external venue contract, account ownership, API permissions, executable quote source, order semantics, withdrawal permissions and reconciliation feed. Keep venue secrets in deployment secrets, never in client code or Firestore documents.
5. Complete the standard or Derived market's independent readiness gates. A successful admin login is not a trading approval.
6. Run order lifecycle tests in a non-production environment first: accepted, rejected, duplicate idempotency key, timeout/ambiguous outcome, close, settlement, worker restart, duplicate callback and reconciliation mismatch.
7. Only after written company authorisation and all applicable gates pass, conduct a separately approved, capped pilot using company funds. Set hard per-order, aggregate exposure and daily-loss limits, and verify the kill switch before the first order.
8. Produce an evidence pack: venue order/execution IDs, timestamps, quote/fill prices, fees, balanced ledger entries, opening/closing balances, settlement, reconciliation result, operator audit trail and exceptions.

## Non-negotiable boundaries

- Never use customer funds, customer wallets, or an administrator's personal balance as demonstration capital.
- Never label a simulated/paper fill as an actual venue execution.
- Never bypass KYC, risk limits, disclosure, legal/compliance, treasury, model-validation, worker-health or kill-switch controls.
- Never set production flags or seed treasury merely to make the readiness screen appear green.
- Do not expose venue credentials, full bank details, customer PII or private evidence links in the company dashboard.
- The company demonstration endpoint is status-only. Actual real-money activation and order placement remain separate, explicitly approved changes.

## Acceptance criteria

- Only verified administrators with a valid Admin PIN can read the readiness endpoint.
- The endpoint is read-only and returns `Cache-Control: no-store`.
- Missing company provisioning is reported as `NOT_PROVISIONED`, not silently created.
- Standard and Derived readiness are evaluated by the same server-side gates used by order execution.
- No endpoint in this feature can transfer funds, mutate trading permissions, enable a market, or submit an order.
- A company pilot is not declared ready while any market-specific production blocker remains.
