# Firebase to Supabase migration

## Current cutover attempt (2026-12-08)

This migration is **not complete**. Registration, login, Google OAuth initiation, email verification, password recovery, TOTP MFA, session restoration, route guards, admin token verification, and account identity provisioning now use Supabase Auth and Supabase APIs. Middleware refreshes cookie sessions and protects private pages. Profile creation/synchronization and account/referral identifiers are described in a versioned SQL migration that has **not** been applied to the target database. Phone OTP is not configured. Many application data features still use Firestore, and Firebase packages remain required for those features and push delivery.

Verification of this attempt:

- `npm run test:unit`: passed, 507 passed and 0 failed. Stale Firebase-auth assertions were replaced with checks for Supabase flows and middleware.
- `npm run lint`: passed (564 TypeScript/JavaScript files).
- `npm run typecheck`: passed.
- `npm run build`: passed, including static generation of 164 pages. An initial build exposed `node:crypto` entering a shared instrumentation bundle through the Firestore logging helper; the hook now uses edge-safe console logging. The existing `@vladmandic/face-api` dynamic-dependency warning remains.
- Source scan: no Firebase Auth SDK, Firebase Admin Auth, or Identity Toolkit calls remain under `src`; Firestore, Firebase Admin Firestore, and Firebase Messaging still remain.
- Supabase migration application, live registration/login, Vercel deployment, financial/RLS verification, broker flows, and push/realtime verification have not been performed.

The repo still has direct Firebase data/messaging imports in 191 source files, and the Firebase SDK/Admin packages remain necessary for those paths. Do not remove those dependencies or switch production traffic until the remaining application data paths are migrated, data is backed up and reconciled, and the target schema/policies are applied and verified.

## Repository findings

Varban Market is a Next.js 15 App Router application. Supabase Auth is now the active identity backend, while Firestore remains the general application data backend. A Supabase-only VSMI persistence slice is implemented with versioned SQL, but that migration is not yet applied to the target project. The repository has no prior Supabase application source in Git history (one initial commit and one branch).

Firebase services still found in active code:

- Cloud Firestore and Firebase Admin Firestore: user profiles and nested account data, wallets and transaction records, payment callbacks, KYC, notifications, support chats, admin settings and audit logs, automation queues, and standard/derived live trading ledgers.
- Firebase Cloud Messaging: browser push token registration and server-side notification delivery.
- Firebase Storage: an Admin SDK bucket accessor exists but has no application call sites; KYC file uploads and signed review links use Cloudflare R2 instead.
- Firebase Emulator/rules tooling: Firestore rules and emulator-based tests.

No Firebase Realtime Database, Cloud Functions, or Firebase Hosting integration was found in the inspected application files. Cloudflare R2 is the active file store and remains in place. Neon was previously used for VSMI persistence; the app code and dependency have now been moved to Supabase, while existing Neon connection values remain in ignored environment files pending a separate dependency/data review.

## Migration checklist

- [x] Inspect framework, dependencies, existing Supabase SQL, environment examples, and runtime Firebase service usage.
- [x] Add the official Supabase JavaScript and SSR packages and cookie-aware browser/server/admin client factories.
- [x] Add placeholder-only Supabase environment variable documentation; preserve the current Firebase variables while the runtime cutover is pending.
- [x] Remove the unused Firebase Admin Storage accessor; KYC file storage remains on its existing Cloudflare R2 integration.
- [x] Point local, preview, and production Supabase URL/API key variables at project `rduervwwhfdkkfnahsqq`; preserve all other environment values and keep secrets in ignored environment files.
- [x] Move VSMI persistence from Neon to server-only Supabase PostgREST and atomic RPCs; remove the Neon package from manifests and lockfile.
- [x] Add additive VSMI tables, append-only tick protection, restricted grants, and atomic bootstrap/commit RPC definitions in `db/migrations/20261208_001_vsmi_engine_supabase.sql`.
- [ ] Apply and integration-test the VSMI migration in staging, then reconcile/transfer any existing VSMI records before production use.
- [ ] Verify client login, registration, email verification, password recovery, Google OAuth, and TOTP MFA against the target project's configured Auth providers and redirect URLs.
- [x] Add Supabase session refresh middleware for the Next.js 15 App Router and update API authorization to validate Supabase access tokens.
- [ ] Map each Firestore collection/subcollection and query to relational tables, indexes, constraints, and least-privilege RLS policies.
- [ ] Move financial, payment, withdrawal, and trading mutations to transactional PostgreSQL functions or trusted server routes.
- [ ] Replace Firestore realtime listeners with Supabase Realtime where the UI depends on live updates.
- [ ] Replace Firebase Cloud Messaging push delivery and preserve notification preferences and delivery behavior. Cloudflare R2 remains the active file store; no Firebase Storage call sites were found.
- [ ] Add a repeatable, audited data export/import process and an account migration / password reset plan.
- [ ] Remove Firebase SDKs, service-account code, rules, emulator scripts, deployment references, and documentation only after all Firebase-backed features have replacements.
- [ ] Apply migrations in a staging project; verify auth, CRUD, RLS, protected routes, storage, realtime features, and financial invariants before production cutover.

## Supabase configuration

Set these in the local development environment and deployment secret manager:

- `NEXT_PUBLIC_SUPABASE_URL`: `https://<project-ref>.supabase.co`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: `sb_publishable_...` (browser safe; database access remains governed by RLS)
- `SUPABASE_SECRET_KEY`: `sb_secret_...` (server only; privileged operations only)
- `SUPABASE_DB_URL`: PostgreSQL connection string for trusted migration tooling only; never expose it to browser code.

The Supabase client factories are in `src/lib/supabase/`. The target URL and keys were added to `.env.local`, `.env.preview`, and `.env.production`; other values in those files were preserved. These files are ignored by Git. `.env.example` contains placeholders only. The target was verified read-only: Auth settings returned HTTP 200, the `profiles` REST endpoint returned HTTP 200, and PostgREST OpenAPI listed 10 exposed tables. The preview and production project references previously differed and are now aligned.

## Cutover and data migration notes

The target currently exposes these tables: `profiles`, `transactions`, `positions`, `sessions`, `news_cache`, `settings`, `watchlist`, `articles`, `admin_logs`, and `contact_messages`, plus the `is_admin` RPC. The requested financial/trading queues, ledgers, KYC, and Firebase-shaped profile subcollections are not present in the inspected API schema. The target schema and RLS still need a full privilege and policy review. The app still relies on Firebase at runtime, so Firebase must remain configured until each feature has been ported and records reconciled. Do not apply the legacy `SUPABASE_RULES.sql` or `SUPABASE_SETUP.sql` blindly: they include broad policies and/or RLS reset behavior and are not safe replacements for the live Firestore rules.

No Firebase export, production backup, financial reconciliation, auth user import, or storage transfer has been performed. `DATABASE_URL` in local and production environment files still points to Neon; runtime VSMI code no longer reads it, but do not remove it until any other operational dependency and retained Neon data have been checked.

## Verification record (2026-12-08)

- `npm run test:unit`: 506 passed, 0 failed. This includes the VSMI persistence assertion updated for Supabase RPC use.
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run build`: passed, with the existing `@vladmandic/face-api` dynamic dependency warning.
- Client bundle scan: the supplied `sb_secret_...` value was not found under `.next/static`.
- Target-project checks were read-only. No Supabase SQL migration was applied, and no live Auth, payment, trading, RLS, realtime, or push flow was tested end to end.
