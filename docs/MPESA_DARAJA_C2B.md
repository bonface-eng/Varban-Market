# Varban Markets — Daraja C2B callbacks

## Registered callback URLs

Production (after the routes have been deployed and verified):

- Confirmation: `https://www.varbanmarkets.com/api/payments/c2b/confirmation`
- Validation: `https://www.varbanmarkets.com/api/payments/c2b/validation`

Both routes accept JSON POST requests and run on the Node.js runtime.

## Safety and settlement boundary

- The confirmation route validates the configured shortcode and basic transaction fields, then stores each Safaricom receipt exactly once in `mpesaC2BReceipts/{TransID}`.
- Confirmation records are marked `RECEIVED_UNVERIFIED`, `REQUIRES_PROVIDER_RECONCILIATION`, and `walletCredited: false`.
- **No wallet is credited from a C2B callback.** Daraja C2B callbacks do not include a documented cryptographic signature. A forged callback must not be able to create money.
- A trusted C2B settlement workflow still needs to query Safaricom's Transaction Status API using production organization initiator credentials and verify the receipt, shortcode, amount and account reference before atomically crediting a mapped user wallet.
- The validation endpoint checks the configured shortcode, positive amount, transaction ID/time and optional phone format. If `MPESA_C2B_ALLOWED_REFERENCES` is configured as a comma-separated list, only those exact BillRefNumber values are accepted. If it is unset, syntactically valid transactions are accepted but they are not automatically assigned to a user.
- Safaricom external validation is optional and must be enabled for the shortcode by Safaricom. Until enabled, Safaricom may not call the validation URL.

## Required configuration

Reuse the server-only Daraja variables documented in `MPESA_DARAJA_PRODUCTION.md`, including `MPESA_ENVIRONMENT`, `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, `MPESA_PASSKEY`, `MPESA_CALLBACK_BASE_URL`, and `FIREBASE_SERVICE_ACCOUNT_JSON`.

Optional:

- `MPESA_C2B_ALLOWED_REFERENCES`: comma-separated exact BillRefNumber allow-list. Do not configure a generic value if payments must be allocated to individual user accounts.

## Registering with Daraja

Use the C2B Register URL API after the application is deployed and both endpoints are reachable. Production registration is made against `https://api.safaricom.co.ke/mpesa/c2b/v2/registerurl`; sandbox uses `https://sandbox.safaricom.co.ke/mpesa/c2b/v2/registerurl`. Use the approved production shortcode and production app credentials. The registration body uses `ShortCode`, `ResponseType` (`Completed` or `Cancelled`), `ConfirmationURL`, and `ValidationURL`.

Production URL registration is not a deployment step and must not be attempted until the merchant's Go Live approval and shortcode configuration are confirmed. External validation activation is a separate Safaricom request.

## Operational follow-up required before auto-credit

1. Obtain the production Organization API initiator username, security credential and required Transaction Status API role.
2. Implement and test server-side C2B Transaction Status verification.
3. Define a unique BillRefNumber-to-user mapping and its lifecycle; never guess the wallet from customer phone number or a mutable display name.
4. Add an atomic, idempotent settlement transaction that marks the receipt verified and credits the matching user's real balance.
5. Test duplicate, forged, mismatched-shortcode, unknown-reference, delayed and out-of-order callbacks before enabling live wallet credit.
