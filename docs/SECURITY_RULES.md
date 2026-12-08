# Varban Markets — Security Rules and Access Control

**Canonical source:** `firestore.rules` (Firestore), `storage.rules` (Firebase Storage), and `SUPABASE_SECURITY_HARDENING.sql` (Supabase, only where Supabase tables are actually used).

This document describes the intended access contract. It does not replace server-side authorization, payment-provider verification, or deployment of the rules to the production Firebase project.

## 1. Administrator accounts

The protected administrator email allowlist is:

| Account | Access |
|---|---|
| `macos8388@gmail.com` | Super administrator |
| `gmaina424@gmail.com` | Super administrator |
| `sokkosasa@gmail.com` | Super administrator |
| `bonfacewana3072@gmail.com` | Super administrator |

For email-based elevation, Firebase must report `email_verified == true`. A matching email alone does not bypass the administrator PIN requirement for Firestore-protected admin operations.

A user may also be assigned `users/{uid}.status.role = "Admin"` by a trusted administrator/server process. A client must never be able to grant itself that role. Role-based administrators also require a valid PIN session for Firestore admin access.

**Important:** UI allowlists only decide whether admin navigation/monitor controls are displayed. They are not security controls. Every API route must verify the Firebase ID token, resolve the administrator identity from verified claims or the caller's own protected role document, and call `verifyAdmin()` for privileged operations. Do not trust request-body fields such as `isAdmin`, `role`, `uid`, or `email`.

## 2. Admin PIN lifecycle

- First-time setup is available only after `verifyAdminIdentity()`.
- PIN must be 6–12 numeric digits and confirmation must match.
- Store only a salted PBKDF2-SHA256 hash; never store the PIN itself.
- Five failed attempts trigger a 15-minute lockout. Attempts made during an active lockout are also recorded.
- PIN setup, malformed attempts, failed attempts, lockouts and successful verification write server-side Security Events to `adminLogs`.
- Security events capture request path/method, request ID, source IP and user-agent when supplied by the hosting proxy/request. Never log PIN values, password values, bearer tokens or session-cookie values.
- Rejected authentication and non-admin requests to protected admin APIs are recorded centrally by `verifyAdminIdentity`.
- Successful verification issues a signed, HttpOnly, Secure-in-production, SameSite=Strict cookie for 30 minutes.
- The server also writes an expiry record to `adminPinSessions/{uid}`; clients cannot read or write `adminSecurity` or `adminPinSessions`.
- The per-account PIN lockout is not a substitute for edge/IP/device rate limiting. Configure Vercel Firewall or an equivalent trusted rate limiter before treating the admin PIN endpoint as protected against distributed guessing.
- Rotate `ADMIN_PIN_SESSION_SECRET` if compromised. Keep it in Vercel environment variables; never commit it. Avoid using a service-account JSON blob as the signing secret in production where a dedicated high-entropy secret is available.

## 3. Firestore collection policy

| Path | Read | Client writes | Trusted/admin writes |
|---|---|---|---|
| `users/{uid}` | Owner or admin | Own safe profile/preferences only; signup must be Trader with zero real balance/equity and Not Verified KYC | Admin/server may update account, KYC decision, role and financial fields |
| `users/{uid}/transactions/{id}` | Owner or admin | None | Payment/trading/admin service only |
| `users/{uid}/positions/{id}` | Owner or admin | Demo-only positions with allowlisted fields and stake cap; demo-only settlement updates | Server/admin for real positions and privileged corrections |
| `users/{uid}/kyc_submissions/{id}` | Owner or admin | Owner may create Pending submission pointing into own Storage folder | Admin may review/update/delete |
| `users/{uid}/passkeys/{id}` | Nobody from client SDK | None | Trusted authentication service only |
| `users/{uid}/watchlist`, `notifications`, `sessions`, `bots` | Owner or admin | Owner-scoped only | Admin may support/inspect |
| `conversations/{sess_uid}` and messages | Owner of matching session or admin | Owner may create/update own session and messages | Admin may moderate |
| `error_reports` | Admin | Signed-in user may submit | Admin read |
| `contact_messages` | Admin | Public submission only | Admin moderation |
| `articles`, `news_cache`, `site_profile` | Public read | None | Admin write |
| `settings` | Signed-in users | None | Admin write |
| `certificates` | Public only when `visible == true`; admin sees all | None | Admin write |
| `adminLogs` | Admin | Admin may append; no update/delete | PIN-gated admin append-only audit events |
| `adminSecurity`, `adminPinSessions`, `otp_codes`, `challenges` | Denied to all client SDKs | None | Trusted server only |

Unknown collection paths are denied by default. Collection-group reads for transactions, positions, KYC submissions, and conversation messages are admin-only.

### KYC state transitions

A client may submit KYC only from `Not Verified` to `Pending`, optionally setting `kycSubmittedAt`. It cannot set `Verified`, `Rejected`, `phoneVerified`, or a role. Only an administrator can make a KYC decision. Once an account is Verified or Rejected, the owner cannot resubmit by changing the status.

### Real and demo ledgers

- Browser clients must never create or settle real-money positions or transaction records.
- The client may create a demo position only with `isDemo: true`, a positive stake no greater than 5,000, an allowed status, and an allowlisted field set.
- A real deposit is credited only after a server-verified provider callback, idempotency check, and trusted ledger transaction.
- Real withdrawals, trading settlement, referral payouts, VPS charges, and exchange debits must be server-side and atomic.
- Never treat localStorage, a UI balance, a client-provided amount, or a client-provided provider status as authoritative.

## 4. File storage: current R2 path and Firebase Storage baseline

**Current KYC/profile uploads use Cloudflare R2, not Firebase Storage.** The client calls `/api/storage/presigned-url`; the server verifies the Firebase ID token, derives the UID from that token, validates MIME type and the 10 MiB size limit, and signs a 10-minute PUT for a key under `users/{uid}/kyc/` or `users/{uid}/profile/`. Admin review uses server routes protected by `verifyAdmin()` and streams or signs a short-lived GET. Keep the R2 bucket private; do not expose public object URLs for KYC/profile documents. Continue validating the exact key prefix and rejecting `..` in every read/delete route.

`storage.rules` is a **Firebase Storage default-deny baseline** for any Firebase Storage bucket used by the app in future. It allows only the owner to read/write their own `users/{uid}/kyc/{fileName}` objects, limits uploads to 10 MiB and JPEG/PNG/WebP/PDF, and denies all other paths. It does not govern the current R2 KYC uploads.

Administrators should not receive unrestricted client-SDK access to KYC files. The R2 admin review API must verify the ID token and PIN session, then proxy the file or issue a short-lived signed URL. This preserves the same PIN gate as Firestore admin operations.

## 5. Supabase RLS policy

Where Supabase is used, apply `SUPABASE_SECURITY_HARDENING.sql` only after verifying deployed table/column names. It:
- enables RLS without disabling it;
- removes existing policies on the sensitive profile/news/ledger tables before creating the intended policy set;
- requires verified allowlisted email or a trusted `profiles.role = 'Admin'` for `public.is_admin()`;
- blocks ordinary users from changing profile identity, role, balance, equity, or KYC decision fields via a trigger;
- allows users/admins to select only their own or authorized rows from transactions and positions;
- makes the news cache public-read/admin-write rather than public-write.

The legacy `SUPABASE_RULES.sql` and `SUPABASE_SETUP.sql` are not safe deployment sources: they contain broad legacy policies (including global news-cache write access and/or RLS reset behavior). Do not run them after the hardening SQL. Supabase's JWT/RLS administrator check is a separate boundary and does not automatically inherit the Firebase PIN cookie; do not expose privileged Supabase actions directly to a browser until an equivalent server-side PIN/session check is enforced.

## 6. Known limitations and follow-up requirements

- Firebase Storage rules are newly defined here as a baseline; they still need deployment and emulator tests if Firebase Storage is used. Current KYC/profile objects are in R2, so validate R2 bucket privacy and signed-URL routes separately.
- Confirm the production Firebase project has the same rules as this repository. A committed rules file is not active until deployed.
- Ensure every `/api/admin/**` route uses `verifyAdmin()`, except the PIN bootstrap/verification route, which intentionally uses `verifyAdminIdentity()` before a session exists.
- Add request throttling to all authentication/admin routes, audit all privileged endpoints, and avoid logging PINs, tokens, identity documents, or full payment credentials.
- M-Pesa Daraja now uses authenticated initiation, a per-payment callback capability, live STK Query verification, idempotent server-side ledger settlement, and authenticated status reconciliation. Daraja does not provide a documented cryptographic callback signature; callback payloads are never trusted alone. Live M-Pesa collections still require Safaricom Go Live approval, production credentials, a verified shortcode/passkey, HTTPS callback reachability, a configured KES/USD rate, and controlled live testing. Airtel, Paystack, crypto, VPS and real-trading flows remain blocked until their own trusted server-side settlement paths are implemented and verified.
- Passkey login remains unavailable until the complete server-side WebAuthn credential and Firebase session issuance flow is implemented.
- Firebase Admin SDK/service credentials and all signing/provider secrets must remain server-only.

## 7. Validation and deployment

1. Run `npm run test:rules` with the Firestore emulator available.
2. Add and run Storage emulator tests for owner-only KYC access, file-size/content-type checks, and default deny.
3. Run `npm run test:unit` and `npm run build`.
4. Deploy Firestore and Storage rules to the intended Firebase project using the Firebase CLI after confirming the project alias and reviewing the diff.
5. Verify the production project rules in Firebase Console and test both owner and administrator journeys.

Do not claim the production rules are deployed merely because the repository files have been updated.
