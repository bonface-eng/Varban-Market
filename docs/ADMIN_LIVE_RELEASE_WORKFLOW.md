# Admin live-trading release and compliance reference workflow

## Purpose
The Derived Governance page at `/admin/derived-live` is the administrative control plane for Derived real-money trading. Management supplies official document reference numbers only. The application does not request, upload, store or preview document files.

## Document reference handling
- Eight approval domains are tracked: legal, regulatory, compliance, operations, risk, statistical, durable worker and market model.
- Each domain has its own reference-number input. A reference number must be 3–128 characters and may contain letters, numbers, spaces, periods, underscores, slashes, hashes and hyphens.
- The model-validation report and bank-confirmation document each have separate reference-number inputs.
- The treasury bank-transfer reference remains a separate field from the bank document's official reference number.
- A reference number is a locator supplied by management, not proof that a document exists or is authentic. The assigned independent reviewer must check the original with its issuing source before approving.
- The submitter must be assigned to the domain. A different assigned reviewer must approve it. A submitter cannot approve their own evidence.
- A new submission invalidates the prior approval while a fresh review is pending.
- The system stores the supplied reference number, submitter/reviewer identity, timestamps, expiry, status and management summary in Firestore. It does not store file contents or file hashes.

## Model and treasury evidence
- Statistical validation still requires the full per-case validation matrix, at least 1,000,000 observations per case, calibration within 0.5 percentage points and a 95% confidence interval containing the quoted probability.
- The model report reference number identifies the management-held validation report. The independent reviewer must validate its contents and the submitted matrix.
- Treasury submission requires a positive USD amount, bank transfer reference and bank confirmation document reference number.
- Treasury reconciliation remains a two-person workflow. A reference number alone does not prove that funds arrived; the checker must independently confirm the transfer with the bank before approving. This workflow does not initiate a bank transfer.

## Platform master switch
- Live trading starts disabled unless the server-side control document explicitly enables it.
- An administrator can disable immediately; the API sets `enabled=false` and activates the kill switch.
- Enabling is a two-person action: one administrator requests activation, a different administrator confirms within 30 minutes.
- The server rechecks deployment flags, all eight current independent approvals, treasury reconciliation, settlement worker health, dead-letter counts and independent model validation immediately before activation.
- The master switch does not override deployment environment flags or any server-side risk gate.
- Individual customers still have to complete KYC, accept the current risk disclosure and opt in to their own live account. The admin master switch cannot consent on behalf of customers.

## Operational note
This workflow records document references and independent review. It does not determine whether a document is legally sufficient, verify regulatory status with an issuing authority, fund the company treasury, provide an execution venue, or certify the synthetic market model. Those checks remain the responsibility of the company's qualified reviewers and independent assessors.
