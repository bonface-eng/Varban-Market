# Cloudflare R2 profile image storage

Profile photos and KYC documents share the existing private Cloudflare R2 bucket. No second bucket, public bucket domain, or additional profile-specific environment variables are required.

## Existing Vercel environment variables

Keep the existing configuration:

- `R2_ENDPOINT`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_BUCKET_NAME`

No `R2_PROFILE_BUCKET_NAME` or `NEXT_PUBLIC_R2_PROFILE_PUBLIC_URL` is used.

## Object layout

- KYC documents: `users/{firebaseUid}/kyc/{filename}`
- Profile photos: `users/{firebaseUid}/profile/{filename}`

The bucket must remain private. Do not attach a public custom domain or enable public access on this bucket: doing so could expose identity documents.

## Upload and display safeguards

- Uploads require a verified Firebase ID token; the UID is derived from that token.
- Profile images accept JPG, PNG and WebP only, up to 5 MB. The server checks the file signature.
- KYC files accept JPG, PNG, WebP and PDF up to 10 MB.
- Both purposes use the same configured `R2_BUCKET_NAME` and S3-compatible R2 client.
- Profile photo URLs point to an authenticated same-origin route. The route verifies the signed-in user's UID and exact `users/{uid}/profile/` key prefix before issuing a short-lived signed GET.
- KYC object reads continue to use the existing protected admin/user storage routes.
- Profile object keys and URLs are stored on the authenticated user's Firestore profile.
- Avatar fallback order remains uploaded photo, Firebase/Google photo, then name initials.
- Never return a raw public object URL for files in this shared private bucket.
