# Safaricom Daraja B2C payouts

This integration sends approved USD wallet withdrawals to a Kenyan Safaricom number through Daraja B2C.

## Flow
1. The authenticated user requests a withdrawal. The server reserves the USD amount and snapshots `MPESA_KES_PER_USD`, the exact KES payout, and the destination phone in the transaction. The preview displays the Varban platform fee separately (currently USD 0.00); Safaricom may still apply provider charges to the business account.
2. An administrator with a valid Firebase session and admin PIN reviews the request.
3. Dispatch calls `POST /mpesa/b2c/v1/paymentrequest` with `CommandID: BusinessPayment`. The initiation acknowledgement means accepted for processing, not paid.
4. The unique random callback capability and matching Safaricom conversation IDs correlate result callbacks. A success result is accepted only when receipt, KES amount, and a recipient phone number exposed in Safaricom result parameters match the stored payout; if the callback omits a parseable recipient number, it is held for manual reconciliation. A provider failure refunds the reserved USD amount exactly once. A timeout or inconclusive initiation is held for manual reconciliation and must not be retried blindly.

## Required Vercel environment variables
- Existing Daraja: `MPESA_ENVIRONMENT`, `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, `MPESA_CALLBACK_BASE_URL`, `MPESA_KES_PER_USD`, `MPESA_MIN_AMOUNT_KES`, `MPESA_MAX_AMOUNT_KES`.
- B2C: `MPESA_B2C_ENABLED=true`, `MPESA_B2C_INITIATOR_NAME` and `MPESA_B2C_SECURITY_CREDENTIAL`. The latter is Safaricom's encrypted initiator credential generated with the certificate for the selected Daraja environment. Never store the plaintext initiator password in Vercel or source control.
- Existing Firebase Admin service-account configuration and `ADMIN_PIN_SESSION_SECRET`.

## Callback URLs
- Result: `https://www.varbanmarkets.com/api/payments/b2c/result`
- Queue timeout: `https://www.varbanmarkets.com/api/payments/b2c/timeout`

Register these exact HTTPS callback URLs in the Safaricom B2C application. They are separate from C2B and STK callback URLs.

## Safety and launch gates
- Keep `MPESA_B2C_ENABLED=false` until the sandbox initiator and encrypted credential are configured and callback tests pass. Start in sandbox. Do not enable production dispatch until Safaricom has enabled B2C for the production shortcode, the initiator and encrypted credential are approved, production credentials/callbacks are configured, and a controlled end-to-end payout has been reconciled.
- Daraja callbacks do not carry a documented cryptographic signature. The app uses high-entropy per-withdrawal callback capabilities plus stored conversation-ID, recipient, amount and receipt correlation. Treat callback URLs as secrets; rotate/restrict them if exposed. Reconcile payouts against Safaricom statements and the Daraja portal.
- A timeout or unknown initiation outcome is never proof of failure. Do not retry automatically; manually reconcile with Safaricom first.
- A successful initiation response does not mean the recipient has been paid. Only a correlated successful result with matching receipt, amount and recipient changes the transaction to Paid.
- No browser code receives the initiator credential or calls Daraja directly.
- B2C only sends to Kenyan mobile numbers accepted by the existing phone normalizer; use a Safaricom-enabled recipient number.
