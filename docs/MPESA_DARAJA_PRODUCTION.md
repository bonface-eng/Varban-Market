# Varban Markets — M-Pesa Daraja production setup

## What is implemented

- Server-only Daraja OAuth, STK Push and STK Push Query clients.
- Explicit sandbox/production host selection. A production deployment rejects sandbox mode unless the exceptional override is deliberately enabled.
- Authenticated wallet initiation. The account UID is derived from the verified Firebase ID token; the request body cannot choose a wallet.
- KES amount and Kenyan Safaricom phone validation.
- A per-user idempotency key to prevent repeat taps/retries from creating another STK request.
- A unique, high-entropy callback capability for each payment. Only its hash is stored.
- Callback processing that treats callback JSON as an untrusted notification and verifies the CheckoutRequestID against Safaricom using STK Push Query before settlement.
- Authenticated payment-status reconciliation for callbacks that are delayed or missed.
- Atomic, idempotent Firestore settlement: a confirmed payment and the user's USD wallet balance are updated in the same Firestore transaction.
- A persistent KES amount, exchange rate, USD credit amount, phone, provider references and receipt number in the transaction record.
- A real-account-only wallet form. The client never writes or increments the real wallet balance.

## Important callback security detail

Daraja STK Push callbacks do not provide a documented per-request cryptographic signature/HMAC that this application can verify. Do not describe the callback body itself as signed or cryptographically authenticated.

This implementation uses two controls instead:

1. The callback URL contains a unique 256-bit random capability token for the payment. Only its SHA-256 hash is stored in Firestore.
2. A callback never credits the wallet by itself. The server makes an authenticated STK Push Query to Safaricom for the stored CheckoutRequestID and settles only when Safaricom returns a successful result. Callback amount and phone fields, when present, must also match the original server-side payment intent.

The authenticated status endpoint uses the same Daraja query path so a missed callback can still be reconciled. It retries reconciliation for `Initiating`, `Pending`, and `InitiationUnknown` records whenever a CheckoutRequestID has been saved. If the provider query is unavailable or inconclusive, the payment remains pending and no balance is credited.

## Required Vercel environment variables

These are server-side Vercel variables; do not use a `NEXT_PUBLIC_` prefix or commit their values. Production Daraja credentials and shortcode are provisioned for the Production target only. Sandbox credentials remain isolated to Preview. Production is configured with `MPESA_ENVIRONMENT=production`, `MPESA_CALLBACK_BASE_URL=https://www.varbanmarkets.com`, and the approved initial `MPESA_KES_PER_USD=130.00`. Configuration presence does not prove Safaricom Go Live approval or successful live payment processing.

| Variable | Purpose |
| --- | --- |
| `MPESA_ENVIRONMENT` | Set to `production` for live collections. Use `sandbox` only in isolated preview/staging. |
| `MPESA_CONSUMER_KEY` | Daraja production app consumer key. |
| `MPESA_CONSUMER_SECRET` | Daraja production app consumer secret. |
| `MPESA_SHORTCODE` | Production PayBill or Till shortcode approved by Safaricom. |
| `MPESA_PASSKEY` | Production Lipa na M-Pesa Online passkey for the shortcode. |
| `MPESA_CALLBACK_BASE_URL` | Public HTTPS origin only. Production is `https://www.varbanmarkets.com`; do not include a route path. |
| `MPESA_KES_PER_USD` | Approved KES-to-USD conversion rate used to credit the USD wallet. The rate is captured on each payment intent. |

Optional configuration:

- `MPESA_TRANSACTION_TYPE`: `CustomerPayBillOnline` (default) or `CustomerBuyGoodsOnline` for a Till arrangement.
- `MPESA_TILL_NUMBER`: required when using `CustomerBuyGoodsOnline`; the Till number sent as Daraja `PartyB`. `MPESA_SHORTCODE` remains the BusinessShortCode / Store or Head Office shortcode.
- `MPESA_ACCOUNT_REFERENCE`: short statement reference (default `VARBAN`).
- `MPESA_MIN_AMOUNT_KES`: minimum amount (default 10).
- `MPESA_MAX_AMOUNT_KES`: maximum amount (default 250000; cannot exceed 250000).

Also ensure `FIREBASE_SERVICE_ACCOUNT_JSON` is configured for the same Firebase project. The Admin SDK uses it for trusted payment and balance writes.

## Safaricom go-live prerequisites

1. Register the business and Daraja application with Safaricom.
2. Complete Safaricom's Go Live approval for the production app and the exact PayBill/Till shortcode.
3. Obtain the production consumer key, consumer secret and Lipa na M-Pesa passkey. Sandbox credentials are not production credentials.
4. Confirm the shortcode is enabled for M-Pesa Express and that the selected transaction type matches the PayBill/Till configuration.
5. Configure the Vercel production variables above and redeploy.
6. Confirm the generated callback URL is publicly reachable over HTTPS and is not blocked by deployment protection, middleware, bot protection or an IP allowlist.
7. Run a controlled low-value live payment from an authorized test account. Confirm the STK prompt, callback delivery, successful STK Query, receipt number, exactly-once wallet credit and transaction history.
8. Test cancellation, timeout, duplicate callback, callback-before-STK-response, missing callback followed by status query, and a provider outage. None may credit a failed, pending or inconclusive payment.
9. Reconcile the credited USD amount against the captured KES amount and the approved exchange rate. Confirm the displayed wallet currency and any applicable fees with the business owner.

## Endpoints

- `POST /api/payments/mpesa/stk-push` — authenticated initiation; requires an `Idempotency-Key` header and JSON `{ "amountKes": 100, "phoneNumber": "07..." }`.
- `POST /api/payments/mpesa/callback?token=...` — public Daraja callback endpoint; token is generated per payment and never returned to the browser.
- `GET /api/payments/mpesa/status?paymentId=...` — authenticated status query for the signed-in user's own payment.

## Release gate

The source integration is implemented, but live collections must remain disabled operationally until production Daraja credentials, the shortcode, approved exchange rate, callback reachability and a real end-to-end transaction have been verified. A configured environment variable is not proof that Safaricom has approved the app or that the live account can collect funds.
