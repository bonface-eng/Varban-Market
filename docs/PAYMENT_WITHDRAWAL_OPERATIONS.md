# Payment and withdrawal operations

## M-Pesa STK recovery
- Configure a high-entropy `CRON_SECRET` in the Vercel Production environment. Vercel Cron sends it as `Authorization: Bearer <CRON_SECRET>`.
- `/api/cron/mpesa/reconcile` runs every two minutes and queries Safaricom for stale STK payments with a stored CheckoutRequestID.
- Only a provider-confirmed success credits the wallet. Safaricom result codes 1032 and 1037 release the pending prompt lock as cancelled/timed out.
- If the initiation request timed out before a CheckoutRequestID was stored, the worker deliberately does not unlock it. Reconcile that payment manually with Safaricom before clearing the lock; a network timeout is not proof that no prompt was created.

## USDT TRC20 withdrawals
- Customer requests are limited to USD 10–5,000 and a syntactically valid TRON Base58 address. The requested USD amount is treated as a 1:1 USDT amount for this manual settlement flow; confirm this commercial policy before enabling production withdrawals.
- The amount is reserved atomically from the real wallet. One pending withdrawal per user is enforced.
- Requests enter the existing admin withdrawal queue with a 15-minute settlement target. The target is an operational SLA, not a promise of blockchain confirmation.
- An administrator must approve the request, independently verify the on-chain USDT TRC20 transfer to the exact stored address and amount, then record the 64-character transaction hash.
- A transaction hash can only be used once. The server marks the withdrawal Paid and releases the user's pending-withdrawal lock only after the admin settlement action succeeds.
- Rejected requests are refunded through the existing admin withdrawal review flow. Uncertain transfers must remain under reconciliation; never refund and resend based only on a timeout.

## Production caution
The crypto settlement action records an administrator attestation; it does not independently query TronGrid or verify token contract logs. Do not use the action unless the administrator has independently confirmed the successful transfer on-chain.
