# Security hardening deployment notes

This branch is intentionally a draft. Do not deploy it to production until the checklist below is complete.

## Required server environment variables

### Firebase trusted server writes

The OTP and payment API routes now use the server-only Firestore REST helper at
`src/app/lib/server/firestore-admin-rest.ts`. Configure
`FIREBASE_SERVICE_ACCOUNT_JSON` in the hosting provider's server environment.

The value must be the complete JSON service-account key for the same Firebase
project configured by `src/firebase/config.ts`. Grant the service account only
the Firestore permissions required by these server workflows (Firestore
read/write access to the application database). Never expose this variable to
the browser, prefix it with `NEXT_PUBLIC_`, commit it, or paste it into source
control. Rotate the key immediately if it is exposed.

If the variable is absent or invalid, OTP and payment ledger operations fail
closed. Confirm the hosting provider supports multiline JSON secrets or store
the JSON as a single-line escaped value.

### Synthetic price engine

Set `SYNTHETIC_ENGINE_SECRET` to a randomly generated secret of at least 32
characters. There is no longer a development fallback secret. Without this
value, the synthetic feed returns HTTP 503.

The revised price engine is a deterministic, random-access multi-scale
log-price signal anchored at the configured anchor tick. It is not a market
price oracle and must not be represented as externally sourced pricing. Review
the model and run repeatability/range tests before enabling any trading
workflow that depends on it.

### SMS verification

Configure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and
`TWILIO_PHONE_NUMBER`. Keep these server-side. OTP values and WebAuthn
challenges are now inaccessible to client SDKs; trusted server routes manage
them.

## Important feature status

- Passkey endpoints currently return HTTP 410. The previous implementation
  used a shared placeholder user and did not create an authenticated Firebase
  session. Do not advertise passkey sign-in until a complete per-user
  WebAuthn flow with server-side challenges, credential counters, and Firebase
  session/custom-token issuance is implemented.
- M-Pesa Daraja now has authenticated STK initiation, a per-payment callback
  capability, provider-side STK Query verification, idempotent Firestore
  settlement, and authenticated status reconciliation. Daraja callbacks do
  not provide a documented cryptographic signature; never trust callback JSON
  alone. Keep live collections operationally gated until Safaricom Go Live,
  production credentials, shortcode/passkey, HTTPS callback reachability,
  KES/USD conversion rate, and a controlled real payment have all been
  independently verified. See `docs/MPESA_DARAJA_PRODUCTION.md`.
- Airtel initiation remains disabled until its provider verification,
  idempotency, and trusted settlement flow is implemented.
- Paystack deposits and crypto withdrawals remain disabled. USDT TRC20
  deposits now use an authenticated server submission route and an admin-only
  manual review queue. The submitted transaction ID is reserved uniquely to
  prevent duplicate claims. No balance is credited at submission. An admin
  must independently verify the successful transaction, official TRON USDT
  token contract, exact destination wallet, confirmations, and received USDT
  amount on TronScan, then enter the observed amount before approval. The
  server credits the matching amount as USD in the same idempotent ledger
  commit as the transaction confirmation. This is manual verification, not
  automated chain monitoring; keep deposits operationally paused until the
  wallet is controlled by the company, the on-chain procedure is tested, and
  treasury/accounting reconciliation is approved.
- VPS purchases are disabled. The old client-side transaction creation and
  balance deduction path has been removed from the purchase handler. Do not
  sell or provision paid VPS plans until a trusted order/payment/provisioning
  backend exists.
- The Supabase migration in `SUPABASE_SECURITY_HARDENING.sql` is a separate
  migration and must be checked against the live schema and existing policies
  before execution.

## Validation checklist

1. Set the required secrets in a non-production preview environment.
2. Confirm `FIREBASE_SERVICE_ACCOUNT_JSON` is provisioned only as a server
   secret in preview/staging; verify trusted Firestore REST operations succeed
   and client SDK access remains denied.
3. Run `npm ci`.
4. Run `npm run test:rules` with the Firestore emulator available.
5. Run `npm run build`.
6. Exercise OTP send/verify with a test phone and confirm client Firestore
   reads/writes to `otp_codes` and `challenges` are denied.
7. For M-Pesa, verify production Daraja configuration, Safaricom Go Live
   approval, callback reachability, STK Query reconciliation, duplicate
   callback handling, and exactly-once wallet credit with a controlled low-
   value real transaction. Do not treat sandbox tests or configured secrets
   as proof of production readiness. Airtel, Paystack and crypto withdrawals remain disabled. Exercise USDT TRC20
   deposits only in a controlled staging environment until the receiving
   wallet, TronScan verification procedure, duplicate-hash protection and
   exactly-once USD ledger credit have been independently tested.
8. Verify synthetic prices are identical for the same absolute tick whether
   requested individually or in overlapping ranges.
9. Review the Supabase migration against the actual staging schema and all
   existing policies before production; the migration replaces policies on
   `profiles`, `news_cache`, `transactions`, and `positions`.
10. Record successful emulator, SQL, build, and staging results before
    removing the draft/release hold.

## Current verification state

The source-level SQL and Firestore changes have regression coverage, and the
workflow is configured to run the emulator suite, PostgreSQL migration smoke
test (including a second idempotency pass), and production build. However,
the latest GitHub Actions runs returned `startup_failure` with zero jobs, so
none of those CI checks can currently be reported as passing. A successful
Vercel preview deployment is not a substitute for Firestore emulator or SQL
policy validation.

The Firebase service-account secret has not been confirmed in preview/staging,
and the Supabase migration has not been run against the deployed schema. Keep
the PR in draft and do not merge/deploy or accept real customer funds until
these validations and the payment-provider work above are complete.

No test or production deployment is implied by the changes in this branch.
