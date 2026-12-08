# Firebase custom email actions — Varban Markets

The Next.js application serves Firebase email action links at:

`https://varbanmarkets.com/auth/action`

This route handles Firebase action modes for email verification, password reset, email recovery, and email changes. The Firebase action handler is an application route; do not use Firebase Hosting's reserved `/__/auth/action` path on Vercel.

## Firebase Console configuration

1. Deploy the Vercel application with `/auth/action` and `/verify-email`.
2. In Firebase Console → Authentication → Settings → Authorized domains, ensure `varbanmarkets.com` is listed.
3. In Authentication → Templates → Email address verification, set the custom action URL to `https://varbanmarkets.com/auth/action`.
4. Set the sender name to `Varban Markets`, From to `no-reply@varbanmarkets.com`, and Reply to to `support@varbanmarkets.com` after Firebase has verified the custom sender domain and DNS records.
5. Repeat the custom action URL setting for Password reset and Email address change templates if the console exposes a per-template field. Firebase notes that the custom action URL may apply to all templates.
6. Test a new email/password registration, email verification, password reset, and an expired/used action code.

## DNS

Publish the SPF, Firebase verification TXT, and two DKIM CNAME records supplied by Firebase in the authoritative DNS provider for `varbanmarkets.com`. Do not replace the Vercel website A/CNAME records. Merge Firebase's SPF include into an existing SPF record if one already exists; a domain must not publish multiple SPF TXT records.

## Signup behavior

Email/password registration sends a verification email and holds the user on a verification-pending screen. The server-side `verifyUser` guard also requires Firebase's verified-email claim for authenticated API calls by default; only legal-acceptance, account-identity, and phone-OTP onboarding endpoints explicitly allow an unverified session. If phone OTP is required, the existing phone step runs first; email verification is still required afterward. Authenticated client routes redirect unverified Firebase users to `/verify-email`. Google sign-in remains supported for provider-verified email addresses.
