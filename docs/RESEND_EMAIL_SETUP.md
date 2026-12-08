# Resend email integration

## Required Vercel environment variables

Configure these as server-only variables in the Production, Preview and Development environments where email delivery is required:

- `RESEND_API_KEY`: Resend API key. Never use a `NEXT_PUBLIC_` prefix.
- `RESEND_FROM_EMAIL`: verified sender, for example `Varban Markets <accounts@your-verified-domain>`.
- `EMAIL_OTP_PEPPER`: long random secret used to hash password OTP codes. Generate a unique value and keep it private.
- `NEXT_PUBLIC_APP_URL`: canonical application origin, normally `https://www.varbanmarkets.com`.

Verify the sender domain in Resend and publish the exact SPF/DKIM records Resend provides in DNS. Add the sending domain to the relevant Resend project and wait for its verification status before production use. Do not invent SPF/DKIM values or replace existing mail-provider records without checking the current DNS zone.

## Implemented flows

- Signup and verification-page resend requests are authenticated with the Firebase ID token, including unverified onboarding accounts. Firebase Admin generates a single-use email verification action link; Resend delivers the branded message.
- Forgot-password OTP request returns a generic response to avoid account enumeration. Verified accounts receive a six-digit code that expires after 10 minutes.
- Authenticated password changes require an email OTP before Firebase Admin updates the password.
- OTP challenges are stored as hashes, limited to five verification attempts and consumed atomically once. Requests are throttled to one per 60 seconds per account and purpose.
- Admin Email Centre is available under Admin > Content & Support. It loads up to 500 user profiles, supports individual selection and client/staff/all groups, sends individual messages (not exposed recipient lists), caps each send at 100 recipients and records a campaign audit entry.

## Production checks before enabling

1. Add all four environment variables to Vercel. Use a distinct random `EMAIL_OTP_PEPPER` for each environment.
2. Verify the sender domain and ensure Firebase Authentication's authorized domains include `www.varbanmarkets.com`.
3. Test signup verification, resend, expired-link resend, forgot-password OTP, invalid/expired/replayed OTP, authenticated password-change OTP and post-reset sign-in.
4. Send a test email to an internal staff account before using the Admin Email Centre for a customer-wide message.
5. Check Resend delivery events and the Firestore `adminEmailLogs` collection. Do not log OTP values or password contents.
