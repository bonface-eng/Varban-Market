# Standard Forex & Crypto live release governance

The Standard live execution control plane is available to administrators at `/admin/standard-live`.

## Two-person release
- Assign two different existing administrator email addresses on the Forex Live Governance page.
- Administrator 1 is the release requester; Administrator 2 is the separate final approver.
- Both must sign in with verified email, administrator access and the normal short-lived Admin PIN authorization.
- The requester submits a 30-minute activation request. The second administrator must approve it from a different account.
- Either administrator can immediately disable the master switch. Disabling sets the kill switch active and cancels any pending request.
- Once configured, only one of the currently assigned release administrators can change the assignments. Assignments cannot change while trading is enabled or a release request is pending.
- Changes and release actions are recorded in `liveExecutionAudit`.

## Where to set the administrators
Open **Admin → Forex Live Governance** (`/admin/standard-live`) and enter:
1. **Administrator 1 · Release requester**
2. **Administrator 2 · Final approver**

This is separate from Derived's administrator assignments, which remain on **Admin → Derived Governance** (`/admin/derived-live`).

## Fail-closed conditions
The Forex release API re-evaluates the existing Standard live gate before the request and again before final approval. It requires:
- `STANDARD_LIVE_EXECUTION_ENABLED=true` in the production deployment environment;
- the Standard execution readiness evaluator to report no blockers;
- a registered execution venue adapter;
- the execution master switch enabled and kill switch inactive after the two-person approval.

The release control does not create or approve a venue adapter, satisfy compliance/readiness fields, fund treasury, or bypass customer KYC and versioned risk disclosure. The repository's Standard execution documentation currently records that no concrete production venue adapter ships in the codebase and that reconciliation/stop-out worker gaps remain. Therefore this admin workflow is not evidence that Forex real-money trading is production-ready. Keep the deployment flag off and the master switch disabled until those blockers are independently resolved and verified.

## Customer Forex page
The Standard terminal's live-access panel continues to use the server-only `GET /api/trade/live/status?market=standard` result. A customer can only opt in after the admin release gate passes, KYC is verified, and the customer accepts the current versioned risk disclosure. The client cannot enable the master switch.
