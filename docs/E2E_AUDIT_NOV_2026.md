# Varban Markets — End-to-End Audit Register

**Audit branch:** `audit/e2e-ui-admin-trading-storage-nov-2026`  
**Baseline:** `main` at `4f30235e24687a1b2ee86e5a03dea3e0fb7f7d56`  
**Audit date:** 7 November 2026

## Audit status and evidence policy

This register separates source inspection from runtime verification. A source review is not an end-to-end pass. Use:

- **FIXED IN BRANCH** — code change made; still requires CI/preview verification.
- **SOURCE REVIEWED** — code paths inspected; no authenticated runtime evidence yet.
- **BLOCKED** — needs an authenticated account, external provider or deployment secret not available to this audit.
- **NOT IMPLEMENTED** — requested workflow does not currently exist.

No real-money trades, payment credits, withdrawals or provider callbacks were simulated.

## 1. Header and shell map

| Surface | Shell owner | Header behavior |
|---|---|---|
| Public marketing routes | Root `src/app/layout.tsx` → `SiteChrome` → `Navbar` / `Footer` | Public navigation and footer |
| Authenticated legacy routes (`/dashboard`, `/orders`, `/history`, `/portfolio`, `/positions`, `/wallet`, `/calendar`, `/referral`, `/account`, `/news`, etc.) | `AuthedLayout` | Workspace header, sidebar and account menu |
| Adaptive public/authenticated routes (`/help/*`, `/news/*`, `/markets/[symbol]`, `/markets/heatmaps`, `/markets/screener`) | `AdaptiveLayout` | Public content for visitors; `AuthedLayout` for signed-in users |
| Admin routes | `/admin/layout.tsx` → `AdminPinGate`, then `AuthedLayout` | Shared workspace header with AdminSidebar; no separate AdminHeader is mounted |
| Standard terminal | `/client/terminal` + `MobileTerminal` | Dedicated full-screen terminal header; mobile component owns its own header |
| Derived terminal | `/client/derived-terminal` + `MobileDerivedTerminal` | Dedicated full-screen terminal header; mobile component owns its own header |

### Duplicate chrome finding

The root layout always mounts `SiteChrome`. Before this branch, `SiteChrome` suppressed public chrome only for signed-in Help routes. `Navbar` and `Footer` suppressed `/client/*` and `/admin/*`, but legacy root routes and authenticated adaptive routes could render the public Navbar/Footer alongside the authenticated workspace shell. This was a genuine double-shell/header/footer condition.

**FIXED IN BRANCH:** `SiteChrome.tsx` now suppresses public chrome for client/admin routes, authenticated legacy workspace routes and authenticated adaptive workspace routes. It also waits for auth resolution on adaptive routes so the public shell does not flash while the authenticated shell is loading.

### Header components that are not duplicate rendered headers

- `AdminHeader.tsx` exists as an older component, but current admin pages use `AuthedLayout` and `AdminSidebar`; no current page imports `AdminHeader`.
- `AuthedLayout` owns the single authenticated/admin app header.
- Terminal pages intentionally bypass `AuthedLayout` because they need a full-viewport trading workspace. Their desktop and mobile headers are separate responsive implementations, not two simultaneous headers.
- Section-level `<header>` elements inside content (for example category headings in the Security page) are content landmarks, not a second application navigation bar.

### Landmark finding

`/admin/security` rendered a nested `<main>` inside the `<main>` supplied by `AuthedLayout`. **FIXED IN BRANCH:** changed the inner landmark to a `<div>` and added a regression assertion. Other inspected client/admin pages did not show nested main landmarks; full route-level browser accessibility testing remains pending.

## 2. Route inventory

### Public and shared routes

- `/`, `/markets`, `/markets/[symbol]`, `/markets/forex`, `/markets/commodities`
- `/how-it-works`, `/how-it-works/payments`, `/technology`
- `/about` and its corporate subpages, `/protection`, `/contact`, `/risk-disclosure`
- `/login`, `/register`, `/forgot-password`
- `/help` and its Help Centre guides (terminal, derived, markets, security, referral, KYC and vaults)
- `/news` and `/news/[id]`

### Authenticated client routes

- `/client/dashboard`
- `/client/terminal`
- `/client/derived-terminal`
- `/client/derived-history`
- `/client/automations` and compatibility route `/client/bots`
- `/client/news` and `/client/news/[id]`
- `/client/calendar`
- `/client/markets`, `/client/markets/heatmaps`, `/client/markets/screener`
- `/client/exchange`, `/client/vps`
- `/client/portfolio`, `/client/positions`, `/client/orders`, `/client/history`, `/client/watchlist`
- `/client/wallet`, `/client/account`, `/client/referral`

### Admin routes inspected

- `/admin`
- `/admin/users`
- `/admin/kyc-approvals`
- `/admin/deposits`
- `/admin/withdrawals`
- `/admin/transactions`
- `/admin/markets`
- `/admin/synthetic-markets`
- `/admin/audit-logs`
- `/admin/storage`
- `/admin/settings`
- `/admin/security`
- `/admin/ai`
- `/admin/inbox`
- `/admin/articles`
- `/admin/certificates`

All listed admin pages use `AuthedLayout`; `/admin/layout.tsx` places `AdminPinGate` around the route tree. The PIN API calls `verifyAdminIdentity`, supports initial setup and confirmation, and rate-limits repeated incorrect PIN attempts. This is source-reviewed, not a substitute for testing each page using an authorized admin session.

## 3. Cookie-style UI consolidation

The existing Cookie Preferences panel is the visual reference: white surfaces, soft grey borders, rounded panels, quiet typography, neutral status treatments, clear spacing and predictable primary/secondary actions.

**FIXED IN BRANCH:**
- Aligned the shared component radius token from 20px to 16px so default Cards and other token-based surfaces better match the cookie panel.
- Reused the same restrained bordered white/grey treatment for the new storage health result and action surfaces.
- Kept the shared authenticated shell as the only application-level header on authenticated/admin routes.

**Still requires visual QA:** pages with bespoke hard-coded panels, gradients, square corners or one-off button styles need a browser screenshot comparison at mobile, tablet and desktop widths. A shared token change alone does not prove every custom surface now matches.

## 4. Cloudflare R2 uploads and admin storage

### Source paths reviewed

- User KYC/profile upload: `/api/storage/presigned-url` → browser PUT to R2 → `KycTab` stores the submission reference.
- Company certificate upload: `/api/certificates/upload-url` → browser PUT to R2 → certificate metadata is saved as a private draft.
- Admin storage browser: `/api/storage/list`, `/api/storage/view-url`, `/api/storage/delete`, `/api/storage/rename`.
- Admin KYC preview uses a separate same-origin object proxy restricted to user KYC/profile prefixes.

### Defects fixed in branch

- R2 upload URL generation now validates `purpose` strictly (`kyc` or `profile`), validates the filename, and returns a clear 503 when R2 credentials/endpoint are not configured.
- Certificate upload URL generation and admin storage APIs fail clearly when R2 is not configured.
- Storage listing now validates prefixes, returns real service errors instead of an empty HTTP 200 response, and exposes continuation tokens for lists larger than 1,000 objects.
- Admin Storage now supports loading additional pages and displays storage errors instead of silently showing an empty folder.
- Folder deletion now paginates all objects and batches deletes; file/folder keys are validated against traversal-like segments and ambiguous separators.
- Folder rename now paginates the entire prefix, validates source/destination keys, blocks moving a folder inside itself and URL-encodes the copy source.
- User directory navigation now targets the actual `users/{uid}/` R2 prefix rather than a slug made from a person's name.
- File preview and rename/delete failures now surface in the UI.
- Added an admin-only disposable R2 diagnostic at `POST /api/storage/health`. It performs a real PUT, GET/read-back comparison and DELETE under `system/health-check/`, and attempts cleanup on failure. The Admin Storage page exposes it as **Test upload**.

### Runtime test status

**PARTIALLY VERIFIED:** the Vercel project has all five R2 environment variable names configured (`R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `NEXT_PUBLIC_R2_PUBLIC_URL`). Secret values were not retrieved. The actual diagnostic still requires a valid admin Firebase session, which was not available to this audit. The new button is the safe way to run the real bucket round-trip. The direct browser presigned PUT path also depends on the bucket's CORS policy; the server-side round-trip does not prove browser CORS. Verify KYC, profile-photo and certificate browser uploads separately with a small test file, then verify object preview and deletion.

## 5. Trading, automation and chat entry

### Standard and Derived terminals

- Standard terminal uses the shared `placeTrade` / `closeTrade` helpers and its quote/position monitor.
- Derived terminal uses the synthetic feed and derived ledger.
- Existing source blocks real-money execution. Trading QA must use DEMO mode and verify balances, positions, settlement and history after reload.
- The trading engine is client-side for practice-account simulation; it is not proof of a production server-side real-money execution/settlement service.

### Market detail trade entry

**Critical source finding:** `/markets/[symbol]` previously returned a fake success after a timeout and generated a random reference without creating a position. This looked like a completed trade but did not enter the trade ledger.

**FIXED IN BRANCH:** the page now validates DEMO mode, quote freshness and stake range, calls the shared `placeTrade` helper, displays the actual position ID on success and reports the actual failure. The displayed potential profit now reflects 85% profit rather than 185% payout.

### Automations

- Source review confirms the automation engine evaluates saved strategies against live price observations, uses Firestore transaction locks/cooldowns/daily limits, routes standard orders through `placeTrade`, routes derived orders through the derived ledger, and writes execution history.
- Both standard and derived automation execution are DEMO-only.
- The current “background” runner is browser-hosted: the browser must remain open. It is not a durable server worker and cannot promise execution when all browser tabs are closed.
- A terminal page and the global background host can both instantiate the engine for the same instrument; Firestore execution leases are intended to serialize order attempts. Multi-tab duplicate execution still needs a runtime test.
- Do not market these strategies as profitable or use real funds until the strategy signals, execution and settlement are independently validated.

### Chat trade entry

**NOT IMPLEMENTED:** `ChatSupport` currently saves support messages and calls `supportChat`; it does not parse a trade intent, create a trade ticket or call the trade ledger. Therefore there is no chat-to-trade entry flow to test today. The support assistant must not be mistaken for an execution interface. If chat trade entry is desired, build it as a separate DEMO-only proposal and explicit confirmation workflow; never allow the assistant to submit a trade from free text without a user review step.

## 6. Admin journey and permissions

- `/admin/layout.tsx` wraps all admin routes in `AdminPinGate`.
- `/api/admin/pin` verifies administrator identity server-side before PIN setup/verification and sets an HTTP-only PIN session cookie after success.
- Admin pages share `AuthedLayout` and `AdminSidebar`; the standalone `AdminHeader` component is not mounted by current routes.
- Admin Security checks presence of Firebase Admin and R2 environment variables without returning secret values.
- Several admin workspaces read/write Firestore directly from the browser and therefore depend on deployed Firestore rules for administrator role checks. These rules and each mutation must be exercised with a real admin session in the preview environment.
- The current source review did not prove every queue mutation, audit-log write, role update, synthetic-market change or article/certificate publish action end-to-end.

## 7. Test plan and current status

| Suite | Status | Evidence / next action |
|---|---|---|
| Source route inventory | SOURCE REVIEWED | Route lists above; compare against deployed navigation |
| Public/authenticated chrome duplication | FIXED IN BRANCH | SiteChrome route suppression; verify guest/signed-in transitions in browser |
| Admin/client landmark structure | FIXED IN BRANCH | Admin Security nested main removed; regression test added |
| R2 path validation and pagination | FIXED IN BRANCH | Source regression tests added; CI required |
| R2 upload/read/delete | BLOCKED | R2 environment variable names are present; run Admin Storage → Test upload with a valid admin session |
| Browser direct PUT CORS | BLOCKED | Test KYC/profile/certificate uploads in a browser against R2 CORS policy |
| Market detail demo order | FIXED IN BRANCH | Regression test guards against random/timer fake success; execute in DEMO and reload |
| Standard terminal lifecycle | SOURCE REVIEWED | DEMO buy/sell, pending fill/cancel, SL/TP, close and reload required |
| Derived contract lifecycle | SOURCE REVIEWED | Tick freshness, entry, expiry/settlement, history and reload required |
| Bot/automation executions | SOURCE REVIEWED | Standard + derived DEMO execution, duplicate tabs, stop/pause, limits and history required |
| Chat trade entry | NOT IMPLEMENTED | No trade-entry action exists in ChatSupport |
| All 16 admin pages | SOURCE REVIEWED | Authenticated admin browser walkthrough and mutation checks required |
| Full mobile/tablet/desktop visual audit | BLOCKED | Capture 360, 390, 768, 1024, 1280 and wide desktop screenshots |
| Unit tests, Firestore rules tests and production build | PENDING CI | Run the PR workflow and Vercel preview build |

## 8. Acceptance checklist

- [ ] All public routes show only the public shell for visitors.
- [ ] All authenticated/adaptive workspace routes show only the workspace shell when signed in.
- [ ] All 16 admin routes load after Admin PIN and each page's read/write actions are tested.
- [ ] R2 Test upload passes PUT, read-back and DELETE; browser direct uploads pass CORS.
- [ ] KYC/profile/certificate uploads survive refresh and can be previewed/deleted by an authorized admin.
- [ ] Standard and Derived DEMO trades reconcile across balance, positions, history and reload.
- [ ] Automations cannot create duplicate orders across tabs and obey pause, cooldown and daily risk limits.
- [ ] Chat trade entry remains clearly absent or is separately implemented with explicit DEMO confirmation.
- [ ] No critical/high runtime failures, hydration errors, console errors or horizontal overflow remain.
- [ ] Unit tests, Firestore rules tests and production build pass before merge/deploy.

## 9. Responsive visual audit harness (step 6)

**IMPLEMENTED IN BRANCH — execution pending GitHub Actions.**

Added:
- `playwright.responsive.config.cjs`
- `tests/responsive/workspace-responsive.spec.cjs`
- `tests/responsive/authenticated-workspace-responsive.spec.cjs`
- `.github/workflows/responsive-visual-audit.yml`

The suite checks six viewport sizes:
- 360 × 800 and 390 × 844 (mobile)
- 768 × 1024 and 1024 × 768 (tablet)
- 1280 × 900 and 1440 × 1000 (desktop)

It covers the public/authentication route inventory and checks:
- Document/body width against the viewport for horizontal overflow.
- Visible elements extending beyond the viewport and reports likely offenders.
- Mobile login/register/recovery controls for 16px minimum font sizing (iOS focus-zoom prevention).
- Guest access to client/admin routes, ensuring they remain gated and do not leak workspace pages.
- Full-page screenshots and Playwright HTML report as a 14-day GitHub Actions artifact.

The authenticated suite covers all listed client and admin routes when a valid short-lived Playwright storage-state is supplied through the repository Actions secret `PLAYWRIGHT_AUTH_STATE_BASE64`. Without that secret it is explicitly skipped; it does not pretend guest redirects are authenticated page coverage.

The workflow runs for PRs targeting `main` and can also be manually dispatched with an exact preview URL. The default URL is the current branch's Vercel preview alias.

**Execution boundary:** the Vercel preview is now confirmed READY, but this environment cannot resolve external Vercel hosts to run Chromium directly, and the workflow has not yet returned a GitHub Actions result. Therefore the responsive checks are implemented but not yet passed. Review the uploaded screenshots and test report before treating step 6 as verified.
