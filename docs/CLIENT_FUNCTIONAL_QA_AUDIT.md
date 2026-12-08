# Varban Markets — Client Functional QA Programme

Baseline: `main` at `e866d1286551758720a855f652b3d4ed16ceb119` (6 Nov 2026).
Working branch: `audit/client-functional-reliability-nov-2026`.

## Purpose and acceptance policy

This is a source-driven audit register, not a claim that every route has passed runtime testing. A page is only PASS after its visible controls, API/database effects, persistence, error/loading states, access control and responsive layouts have been exercised. Use four statuses: PASS (verified), FAIL (reproduced defect), BLOCKED (external service/configuration unavailable), NOT TESTED.

Do not use live funds or real-money orders for QA. Use isolated test accounts, demo balances and provider sandbox credentials. Never simulate a payment success in the browser or credit a real balance from client code.

## Route inventory discovered from `src/app/client/**/page.tsx`

- [ ] `/client/account` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/automations` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/bots` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/calendar` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/dashboard` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/derived-terminal` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/exchange` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/history` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/markets/heatmaps` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/markets` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/markets/screener` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/news/[id]` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/news` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/orders` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/portfolio` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/positions` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/referral` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/terminal` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/vps` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/wallet` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security
- [ ] `/client/watchlist` — controls inventory, desktop/tablet/mobile, signed-in/out, persistence and security

Also audit shared route infrastructure: `src/app/client/layout.tsx`, `src/components/layout/AuthedLayout`, profile dropdown, mobile navigation, account-mode selector, global error/loading boundaries and shared forms/dialogs.

## Per-control test record

For every button, link, menu item, tab, form, field, upload, chart interaction, filter, table action and data value, record:

| Field | Required evidence |
|---|---|
| Route + component | Exact route and source component |
| Control | Accessible name / selector and control type |
| Expected / actual | Observable user outcome |
| Backend | Endpoint, Firebase/Supabase path or external provider |
| Persistence | Reload and second-session result |
| Validation | Valid, invalid, boundary and duplicate-submit cases |
| Responsive | 360, 390, 768, 1024, 1280 and wide desktop |
| Security | Authentication, ownership, role and server validation |
| Status | PASS / FAIL / BLOCKED / NOT TESTED |
| Evidence | Test name, screenshot/log or reproducible steps |

## Cross-cutting test suites

### A. Controls and navigation
- [ ] Every visible control has a real outcome; no inert placeholders.
- [ ] Links resolve to the intended route; active navigation matches the route.
- [ ] Menus, dropdowns, tabs, drawers, dialogs and confirmations open/close correctly.
- [ ] Search, sort, filter, pagination, reset, refresh, copy and download actions work.
- [ ] Double submissions are prevented for state-changing actions.
- [ ] Disabled states explain the blocking condition.
- [ ] Keyboard activation, focus visibility, Escape dismissal and accessible names work.

### B. Forms and uploads
- [ ] Required, format, numeric, minimum/maximum and cross-field validation.
- [ ] Server validates the same constraints; client validation is not trusted.
- [ ] Success, validation failure, network failure, timeout and retry states.
- [ ] Loading state and idempotency prevent duplicate submissions.
- [ ] File type/size/corruption checks, progress, retry, replacement and deletion.
- [ ] Private storage paths enforce user ownership; reload/re-login preserves files.

### C. Data integrity
- [ ] Real and demo records/balances never mix.
- [ ] Dashboard, wallet, portfolio, positions, orders and history agree with source records.
- [ ] Every metric has a documented source, unit, timestamp and calculation.
- [ ] Realtime listeners unsubscribe and recover from disconnects.
- [ ] No production placeholders, fake metrics or stale data presented as live.
- [ ] Money uses decimal-safe arithmetic and consistent currency formatting.

### D. Trading
- [ ] Instrument selection, feed reconnect, quote freshness and chart windows.
- [ ] Trade ticket validation, price/payout calculation and confirmation.
- [ ] Open/pending/closed positions persist and reconcile across pages.
- [ ] Close/cancel/SL/TP/order-fill lifecycle is correct after reload.
- [ ] Derived tick history, last-digit counts/percentages and contract settlement.
- [ ] Real trading remains blocked until server-side pricing, authorization and settlement are verified.

### E. Wallet and payments
- [ ] Deposit/withdrawal methods and amount/destination validation.
- [ ] Provider initiation and signed callback/webhook verification.
- [ ] Pending/completed/failed/reversed status reconciliation.
- [ ] Idempotent references and atomic ledger/balance updates.
- [ ] No client-side real balance credit/debit; no trust in client-supplied user IDs.
- [ ] Receipts/export reflect only the selected account mode.
- [ ] Test only with provider sandbox and isolated accounts.

### F. Identity, permissions and account
- [ ] Registration, login, logout, verification, password reset and session expiry.
- [ ] Profile, KYC, preferences, locale, timezone and notifications persist.
- [ ] Role and ownership checks on every API, database rule and storage object.
- [ ] MFA/passkey controls are only shown as enabled when enforced server-side.
- [ ] No privileged profile fields or sensitive credentials exposed to the client.

### G. Automation, exchange, VPS and referral
- [ ] Create/edit/delete/start/stop automation and persistent execution history.
- [ ] Background operation has server-side worker/lease/heartbeat and safe stop.
- [ ] Backtest data, assumptions, risk limits and results are reproducible.
- [ ] Exchange quotes, fees, balances and ledger writes are atomic and server-verified.
- [ ] VPS purchase, provisioning, renewal and cancellation reconcile with provider.
- [ ] Referral attribution and rewards are server-calculated and idempotent.

### H. UI, accessibility, responsive and reliability
- [ ] Sidebar labels/expansion and content offsets at all breakpoints.
- [ ] No horizontal page overflow; tables/forms/dialogs/charts fit viewport.
- [ ] Header and mobile navigation remain usable; no content overlap.
- [ ] Text selection/copy works; inputs retain normal text-selection behaviour.
- [ ] Accessible labels, landmarks, focus order, keyboard and reduced-motion behaviour.
- [ ] No console errors, hydration warnings, unhandled promise rejections or failed requests.
- [ ] Polling pauses when hidden; subscriptions/timers clean up; retry/backoff exists.

## Source review findings (not runtime-verified)

| Area | Finding | Priority | Status |
|---|---|---:|---|
| Global text selection | Global `user-select: none` blocked normal copying/selection; removed in this branch. | Medium | FIXED IN BRANCH |
| Dashboard / portfolio | Current source already uses shared account-mode and positions hooks; validate real/demo consistency with runtime tests. | High | NOT TESTED |
| Standard terminal | Current page calls shared `placeTrade` / `closeTrade` helpers; verify full lifecycle with demo account and reload. | Critical | NOT TESTED |
| Derived terminal | Last Digit Intelligence and native SVG chart retained; verify tick source, distribution and settlement end-to-end. | High | NOT TESTED |
| Payments | Wallet currently displays explicit unavailable messaging for deposit/withdrawal; do not present these as operational until secure server callbacks and ledger are implemented. | Critical | BLOCKED |
| Real-money trading | Real settlement service is not established by the client UI. Keep real-money execution blocked until server-side settlement is proven. | Critical | BLOCKED |
| Bots/automations | Verify persistent backend execution, not just client toggles or local UI state. | High | NOT TESTED |
| Global layout | Inspect AuthedLayout and terminal-specific shells for breakpoint and overlap regressions. | High | NOT TESTED |

## Execution phases

1. [ ] Generate route/component/control inventory from source.
2. [ ] Run static scans for inert controls, missing labels, unsafe client writes and unhandled forms.
3. [ ] Add unit tests for account mode, data filtering, calculations and state transitions.
4. [ ] Repair shared state, navigation, accessibility and persistence defects.
5. [ ] Repair backend integrations only where secure server-side infrastructure exists; otherwise keep clearly blocked.
6. [ ] Run rules tests, unit tests, TypeScript and production build.
7. [ ] Run browser E2E on the viewport matrix with demo/test accounts.
8. [ ] Verify production smoke tests after merge/deploy.

## Definition of done

No critical/high FAIL or unreviewed control on a production route; no false-success financial flows; every route has test evidence; all supported workflows persist after reload; all blocked integrations are visibly and accurately labelled; CI and production smoke tests pass.


### Real-account order execution status

- The account selector and wallet may display a positive real balance, but that balance alone does not establish that live order execution is operational.
- Standard and Derived trade placement remains blocked in REAL mode until a trusted server-side execution and settlement service is implemented, tested, and approved. Browser code must never debit the real balance or create/settle real positions.
- The trading ticket must explain this as a platform availability limitation, not tell funded users to switch to Demo or incorrectly report insufficient balance. Demo remains available for practice; real funds remain untouched.
