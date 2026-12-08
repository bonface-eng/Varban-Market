<!-- Varban Markets engineering handbook -->

<div align="center">

<img src="https://varbanmarkets.com/assets/hero.png" alt="Varban Markets" width="100%" />

# VARBAN MARKETS

**Engineering Handbook · Architecture · Operations · Security · Contribution Standards**

A multi-market trading application engineered around disciplined execution, auditable financial workflows and operational control.

<p>
<a href="https://varbanmarkets.com"><img alt="Production" src="https://img.shields.io/badge/Platform-varbanmarkets.com-111111?style=for-the-badge&logo=googlechrome&logoColor=white"></a>
<img alt="Next.js" src="https://img.shields.io/badge/Next.js-15.2.8-000000?style=for-the-badge&logo=nextdotjs&logoColor=white">
<img alt="React" src="https://img.shields.io/badge/React-18.3.1-149ECA?style=for-the-badge&logo=react&logoColor=white">
<img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white">
<img alt="Firebase" src="https://img.shields.io/badge/Firebase-11.4-FFCA28?style=for-the-badge&logo=firebase&logoColor=111111">
<img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white">
</p>
<p>
<img alt="Node.js" src="https://img.shields.io/badge/Node.js-22%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white">
<img alt="Vercel" src="https://img.shields.io/badge/Deploy-Vercel-000000?style=flat-square&logo=vercel&logoColor=white">
<img alt="TradingView" src="https://img.shields.io/badge/Charts-TradingView-131722?style=flat-square&logo=tradingview&logoColor=white">
<img alt="Deriv" src="https://img.shields.io/badge/Trading_UI-Deriv-FF444F?style=flat-square">
<img alt="Repository" src="https://img.shields.io/badge/Repository-Private-555555?style=flat-square&logo=github&logoColor=white">
</p>

<sub>Maintained for senior engineers, technical leads, reviewers, SREs and security-conscious contributors.</sub>

</div>

---

## 1. Engineering mandate

Varban Markets is a web-based trading and financial operations platform. Its engineering priorities are:

1. **Financial correctness before interface convenience.** Balances, orders, positions, settlements, fees and withdrawals must be derived from authoritative records and deterministic state transitions.
2. **Server authority for privileged operations.** Browser code is not a trust boundary. Administrative actions, secrets, payment callbacks and settlement decisions must be validated by trusted server-side code.
3. **Auditable state changes.** Important financial and administrative mutations should preserve actor identity, timestamps, references, before/after context where appropriate, and a traceable outcome.
4. **Fail-closed controls.** If a required permission, approval, market control, account state or authoritative provider response cannot be verified, the operation must not silently proceed.
5. **Explicit data ownership.** Each workflow must have a documented source of truth. Avoid dual writes, shadow balances and competing client/server calculations.
6. **Operational observability.** Errors should be actionable for operators and traceable by engineers without exposing secrets or sensitive personal data.
7. **Small, reviewable changes.** Financial logic and security rules require focused diffs, regression coverage and deliberate release decisions.

This repository is private. Access to production credentials, customer records and live financial operations must be limited to authorised personnel and the minimum permissions required for their role.

## 2. Product domains

The application brings several trading and account-management capabilities into one platform. These names describe product domains and engineering boundaries; they are not a guarantee that every capability is enabled for every account or environment.

| Domain | Engineering responsibility |
|---|---|
| Trading terminal | Market discovery, charting, order entry, position visibility and trade lifecycle presentation |
| Forex and standard markets | Market quotes, buy/sell workflows, price presentation and provider integration |
| Synthetic / derived markets | Internal market-data generation, contract lifecycle, settlement processing and statistical validation |
| Automation | Strategy configuration, eligibility checks, execution scheduling and monitoring |
| Accounts and wallets | Account identity, practice/live separation, balance presentation and transaction history |
| Deposits and withdrawals | Payment initiation, provider callbacks, reconciliation, withdrawal review and dispatch |
| Administration | Role-aware operational controls, account review, market controls and privileged actions |
| Identity and KYC | Submission, private document storage, review state and controlled access |
| Market intelligence | Market information and news presentation |
| Support and notifications | User-facing assistance, operational notices and delivery workflows |

### Product invariants

- A displayed balance is a projection of authoritative financial records, not an independently editable UI value.
- A submitted order is not a confirmed execution until the relevant execution authority returns and the application records the result.
- A payment initiation is not proof of payment. Provider confirmation and reconciliation are separate states.
- A withdrawal request is not a completed payout. Approval, dispatch and confirmed outcome must remain distinguishable.
- A position is not settled merely because a local timer elapsed. Settlement requires a trusted result and an idempotent state transition.
- Practice and live account contexts must never be mixed implicitly.
- UI visibility is not authorisation. Every privileged server operation must enforce access independently.

## 3. Technology landscape

Versions below are taken from the repository package manifest and configuration at the time this README was updated. The package manifest remains the dependency source of truth.

### Application and language

| Layer | Technology | Purpose |
|---|---|---|
| Web framework | Next.js 15.2.8 | App Router, server routes and application rendering |
| UI runtime | React 18.3.1 / React DOM 18.3.1 | Component model and client interactions |
| Language | TypeScript 5.8.x | Application and server-side type system |
| Styling | Tailwind CSS 4.x | Utility styling and design implementation |
| Component primitives | Radix UI, Base UI | Accessible interaction primitives |
| Class composition | clsx, tailwind-merge, class-variance-authority | Conditional styles and variant composition |
| Icons | lucide-react | Consistent interface iconography |
| Data validation | Zod | Runtime validation at supported boundaries |

### Identity, data and storage

| Technology | Role |
|---|---|
| Firebase Authentication | Application identity and sign-in state |
| Cloud Firestore | Application document database and real-time data access |
| Firebase Admin SDK | Trusted server-side Firebase operations where configured |
| Firebase Storage | Private object storage governed by Storage Security Rules |
| Neon serverless PostgreSQL driver | Present in the dependency set for PostgreSQL-backed integration paths |
| AWS S3 SDK | S3-compatible object-storage client |
| Cloudflare R2 | S3-compatible storage target documented by application configuration |

**Data ownership rule:** Firebase Authentication and Firestore are the primary application identity/data foundation in the current product direction. The presence of a database driver or provider SDK in the dependency manifest does not make that provider the source of truth for every domain. Before changing persistence, identify the owning service, existing migration state, read/write paths and reconciliation requirements.

### Trading, charting and visualisation

- TradingView integrations and Lightweight Charts support market visualisation.
- Deriv SmartCharts Champion and Quill packages provide specialised trading/chart UI integrations.
- Three.js, globe.gl and related packages support 3D or globe-based visual experiences.
- Chart rendering is a presentation layer. It must not become the authority for executable prices, account balances or settlement outcomes.

### Payments, communications and supporting services

- react-paystack is present for Paystack-oriented payment UI integration.
- Twilio is present for communications workflows.
- Vercel Speed Insights provides performance instrumentation.
- OpenTelemetry Jaeger exporter dependencies support tracing integrations where configured.
- html2canvas and jsPDF support document/export experiences.
- SimpleWebAuthn browser and server packages provide WebAuthn building blocks.
- Face-api tooling is present for supported identity-verification experiences.

Do not assume a dependency is active in production simply because it is installed. Verify imports, server routes, feature flags, environment configuration and deployment settings before extending or removing an integration.

## 4. Repository map

The following paths are confirmed by the current repository configuration and application entry points. Explore the source tree before assuming that a feature belongs in a particular folder.

| Path | Responsibility |
|---|---|
| src/app/ | Next.js App Router pages, layouts and API route handlers |
| src/app/layout.tsx | Root metadata, global styles and application providers |
| src/app/globals.css | Global application styling |
| src/app/lib/ | Shared application logic and context modules |
| src/firebase/ | Firebase singleton initialisation, providers, auth and Firestore hooks |
| src/components/ | Shared interface components and product modules |
| public/ | Static assets served by Next.js |
| tests/unit/ | Node test-runner unit tests |
| tests/rules/ | Firestore Rules tests |
| tests/integration/ | Integration tests, including emulator-backed workflows |
| scripts/ | Repository maintenance, linting and validation scripts |
| docs/ | Engineering and product documentation |
| desktop-app/ | Electron desktop application wrapper |
| firestore.rules | Firestore access-control policy |
| storage.rules | Firebase Storage access-control policy |
| firestore.indexes.json | Firestore composite index declarations |
| firebase.json | Firebase resource configuration |
| vercel.json | Vercel scheduled route configuration |
| next.config.js | Next.js package transpilation and remote image configuration |
| tsconfig.json | TypeScript compiler configuration and @/* alias |
| package.json | Dependencies, scripts and runtime versions |

### Navigation strategy for new contributors

Start with the route that owns the user journey, then trace the full request path:

1. Page or component entry point.
2. Shared hook, context or client service.
3. API route or trusted server module.
4. Authentication and role/ownership checks.
5. Provider/database operation.
6. State transition and audit record.
7. UI subscription, cache invalidation or refresh.
8. Tests for success, failure, replay and permission boundaries.

Do not add a second service abstraction before checking whether an established module already owns the operation.

## 5. Runtime architecture and trust boundaries

The platform is a Next.js application with browser and server execution contexts. Treat those contexts as separate security zones.

### Browser responsibilities

The browser may render pages, forms, charts, tables and account dashboards; collect user input and perform immediate format validation; subscribe to authorised real-time data; initiate requests to trusted application endpoints; display pending, confirmed, rejected and failed states; and use Firebase client SDK capabilities only where Firestore and Storage rules explicitly permit the operation.

The browser must not hold service-account JSON, private provider credentials or server-only signing secrets; decide that a payment, trade, withdrawal or settlement has succeeded without an authoritative response; bypass server-side role checks because a user has an admin-looking UI; write privileged financial fields directly when the operation requires trusted server logic; or treat hidden buttons, disabled controls or client route guards as security controls.

### Server responsibilities

Server-side handlers and trusted workers should own operations that require privileged Firebase Admin access, payment-provider secrets or callback verification, market execution or settlement authority, administrative PIN/session verification, cross-account operations, idempotency/concurrency control or durable retries, and audit logging or operational notification.

For each server endpoint, document the caller, authentication method, authorisation policy, input schema, side effects, idempotency strategy and failure semantics.

### Firebase initialisation

The Firebase client singleton is implemented in src/firebase/index.ts and configuration is resolved in src/firebase/config.ts. The singleton initialises the Firebase app, Authentication and Firestore and configures browser-local auth persistence.

Keep client SDK initialisation centralised. Avoid creating independent Firebase app instances in feature components. Server-side Firebase Admin initialisation must remain separate from browser initialisation and must never import service credentials into client bundles.

## 6. Financial domain engineering

Financial code requires stronger guarantees than ordinary CRUD features. Use explicit domain states and preserve the distinction between an instruction, an attempt and a confirmed outcome.

### 6.1 Ledger and balance integrity

For every balance-affecting operation:

- Identify the authoritative ledger or transaction record.
- Use immutable transaction identifiers and stable references.
- Enforce debit/credit symmetry where double-entry accounting is implemented.
- Validate currency, account ownership, account status and available funds on the trusted side.
- Prevent duplicate posting through idempotency keys or deterministic transaction identity.
- Make retries safe.
- Keep transaction status transitions explicit.
- Record the actor or trusted system responsible for the mutation.
- Reconcile derived balances against the underlying financial records.

Never repair a balance by directly editing a displayed balance field unless the documented accounting process explicitly requires a controlled adjustment with an audit trail and corresponding ledger entries.

### 6.2 Order and position lifecycle

Model order submission, acceptance, execution, amendment, cancellation, expiry and settlement as distinct transitions. The UI should render the backend's confirmed state rather than optimistically presenting an unverified state as final.

For external execution providers:

1. Validate the user, account, instrument, direction, size and trading eligibility.
2. Validate market availability and relevant risk controls.
3. Submit through the trusted integration.
4. Persist the provider reference and response.
5. Process asynchronous updates idempotently.
6. Reconcile local state against provider state.
7. Surface actionable failures without leaking credentials or internal stack traces.

### 6.3 Derived / synthetic market processing

The repository contains dedicated test scripts and Firestore indexes for derived-market settlement and automation queues. Treat these as durable background workflows, not as ordinary client-side timers.

Engineering requirements:

- Separate price generation from contract acceptance and settlement.
- Validate engine inputs and configuration before processing.
- Keep server-only engine secrets out of browser bundles.
- Use deterministic identifiers for work items.
- Claim work with a lease or equivalent concurrency guard.
- Respect retry scheduling and attempt limits.
- Make settlement idempotent.
- Record the source result and settlement outcome.
- Ensure expired leases can be recovered safely.
- Test concurrent workers, retries, duplicate delivery and partial failures.
- Monitor queue age, failed attempts and unresolved work.

Statistical prechecks are useful validation gates, but they do not replace production monitoring or independent review of market-generation methodology.

### 6.4 Deposits and payment reconciliation

A payment flow should distinguish at least: request created; provider initiation attempted; provider initiation accepted or rejected; customer action pending; provider confirmation received; confirmation verified; internal transaction posted; and reconciliation completed or exception raised.

Do not infer successful payment from a successful initiation response. Provider callbacks must be authenticated using the provider's supported verification mechanism. Duplicate callbacks must not create duplicate credits. Preserve the original attempt and its audit trail when a user retries.

### 6.5 Withdrawals

Withdrawal handling should distinguish request, review, approval, dispatch, provider acknowledgement, final outcome and reversal/exception. Privileged release actions require server-side authorisation and should be auditable.

A scheduled dispatch endpoint is not proof that a payout was completed. The final state must be based on verified provider or operator evidence.

## 7. Security model

Security is enforced at multiple layers. A control implemented in only one layer is not sufficient.

### 7.1 Authentication and authorisation

- Authenticate every protected request.
- Resolve the actor from a verified session or token, not from a caller-supplied UID.
- Check resource ownership and role permissions server-side.
- Enforce least privilege for staff, administrators, workers and integrations.
- Re-check authorisation for every sensitive mutation.
- Avoid trusting client-supplied role names, account types or approval flags.
- Do not expose administrative endpoints through obscurity or unlinked routes.

### 7.2 Firestore Rules

The repository uses Firestore Rules version 2. The rules include signed-in and ownership helpers, phone-value validation, a constrained KYC submission transition, and an administrative PIN session check for protected paths.

When changing firestore.rules:

1. Identify the exact collection and operation.
2. Define the allowed actor and resource ownership conditions.
3. Validate the shape and permitted field changes.
4. Prevent privilege escalation through caller-controlled fields.
5. Add positive and negative emulator tests.
6. Verify existing application flows remain functional.
7. Deploy rules deliberately and verify the deployed project.

Never solve a permissions error by broadly allowing authenticated users to read or write an entire collection.

### 7.3 Storage Rules and KYC documents

The current Storage Rules define private KYC paths under users/{userId}/kyc/{fileName}. A user can access their own files subject to configured constraints; the default catch-all denies all other access.

The current KYC upload policy restricts file size and accepted MIME types. Keep administrative document review behind an authenticated server workflow that verifies the administrator's authority and provides short-lived access where required.

Do not make KYC documents publicly readable or place private document URLs in logs, analytics events or client-visible error messages.

### 7.4 Secrets and environment variables

Never commit real secrets. Never prefix server-only credentials with NEXT_PUBLIC_.

| Variable | Scope / purpose |
|---|---|
| NEXT_PUBLIC_FIREBASE_API_KEY | Public Firebase web configuration |
| NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN | Public Firebase auth domain |
| NEXT_PUBLIC_FIREBASE_PROJECT_ID | Public Firebase project identifier |
| NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET | Public Firebase Storage bucket identifier |
| NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID | Public Firebase messaging configuration |
| NEXT_PUBLIC_FIREBASE_APP_ID | Public Firebase app identifier |
| NEXT_PUBLIC_FIREBASE_VAPID_KEY | Public web-push VAPID key |
| FIREBASE_SERVICE_ACCOUNT_JSON | Server-only Firebase Admin credentials |
| CRON_SECRET | Server-only authorisation secret for protected scheduled routes |
| VSMI_ENGINE_SECRET | Server-only secret for the independent VSMI engine |
| DATABASE_URL | Server-side pooled PostgreSQL connection string for configured integration paths |
| TWELVE_DATA_API_KEY | Optional server-side market-data provider credential |
| FINNHUB_API_KEY | Optional server-side market-data provider credential |
| ALPHA_VANTAGE_API_KEY | Optional server-side market-data provider credential |

The repository environment example may evolve. Check .env.example and actual runtime validation before adding a variable. Never copy production values into documentation, issue comments, screenshots or test fixtures.

### 7.5 Administrative PIN and elevated sessions

Administrative PIN checks must be verified by trusted code. Session documents must have an expiry and be checked at the point of use. A previously valid session must not be treated as permanently valid.

Protect against brute-force attempts and PIN enumeration; session replay and stale sessions; cross-user session reuse; client-side-only PIN verification; privileged operations that omit the PIN/session check; and sensitive error responses that reveal whether a PIN or account exists.

### 7.6 Web security and privacy

- Validate untrusted input at API boundaries.
- Use safe output rendering and avoid unsafe HTML injection.
- Apply rate limits to authentication, payment, KYC and other abuse-sensitive endpoints.
- Avoid logging tokens, passwords, PINs, full payment credentials or private identity documents.
- Use secure cookie and session settings appropriate to the deployment.
- Review CORS, callback verification and redirect destinations when integrating third parties.
- Keep error messages useful without disclosing implementation details to end users.

## 8. Scheduled jobs and background processing

The current vercel.json configures these scheduled routes:

| Route | Schedule | Intended workflow |
|---|---:|---|
| /api/derived/settle | Every minute | Derived contract settlement processing |
| /api/cron/withdrawals/auto-dispatch | Every minute | Eligible withdrawal dispatch workflow |
| /api/cron/trade/stop-out | Every minute | Stop-out monitoring workflow |
| /api/cron/alerts/evaluate | Every minute | Alert evaluation |
| /api/cron/mpesa/reconcile | Every two minutes | M-Pesa reconciliation |

These schedules are deployment configuration, not evidence that a job is healthy or that a business operation completed. Each route must independently authenticate the scheduler, validate its inputs, enforce concurrency control, process bounded batches and return observable outcomes.

### Worker design checklist

- [ ] Verify scheduler authentication before doing work.
- [ ] Use a bounded batch size and execution budget.
- [ ] Acquire a lease or transaction-based claim before processing an item.
- [ ] Make each item idempotent.
- [ ] Persist attempt count, last error category and next retry time.
- [ ] Distinguish retryable from permanent failures.
- [ ] Release or expire leases safely.
- [ ] Emit structured logs and operational metrics.
- [ ] Alert on growing queue age and repeated failures.
- [ ] Provide a safe replay or reconciliation procedure.

## 9. Local development

### Prerequisites

- Node.js 22 or newer.
- npm.
- Git.
- Access to the private GitHub repository.
- Firebase project access appropriate to the task.
- Local environment variables for the services required by the feature being developed.

### Clone and install

    git clone https://github.com/Kmaina32/Varban-Markets.git
    cd Varban-Markets
    npm install

### Configure the environment

Create a local .env.local from the current .env.example and populate only the variables needed for your task.

    # Windows PowerShell
    Copy-Item .env.example .env.local

    # macOS / Linux
    cp .env.example .env.local

Do not commit .env.local. Use development credentials and non-production test accounts. Do not run destructive scripts against production services.

### Start the application

    npm run dev

The Next.js development server normally serves the application at http://localhost:3000.

### Core verification commands

    # Unit tests
    npm run test:unit

    # Source lint / repository checks
    npm run lint

    # TypeScript validation
    npm run typecheck

    # Firestore Rules tests in the emulator
    npm run test:rules

    # Derived-market Firestore integration tests
    npm run test:derived:emulator

    # Derived-market statistical precheck
    npm run test:derived:stats

    # Standard-market Firestore integration tests
    npm run test:standard:emulator

    # Production build (prebuild runs unit tests, lint and typecheck)
    npm run build

The emulator-backed commands use Firebase CLI through npx. Ensure the local environment can download or resolve the required CLI package. If a test depends on a provider credential or external service, document that dependency and provide a safe fixture or mock for deterministic CI execution.

### Desktop wrapper

The repository contains a desktop-app/ Electron wrapper. The package manifest exposes:

    npm run desktop:dev
    npm run desktop:build

Review the desktop package's own scripts and packaging configuration before changing release behaviour. Desktop builds should not introduce a separate or weaker authentication model.

## 10. Test strategy

Tests must prove business invariants, not merely that components render.

### Unit tests

Use unit tests for input parsing and validation; financial arithmetic and rounding; state-transition rules; idempotency-key construction; provider response mapping; retry and backoff decisions; permission decision helpers; market-data transformations; and time-boundary and expiry calculations.

Use fixed clocks and deterministic fixtures for time-sensitive tests. Avoid floating-point arithmetic for money unless the domain explicitly defines and safely handles the representation.

### Firestore Rules tests

For every protected collection, test unauthenticated read/write denial; authenticated non-owner denial; owner access to permitted fields; attempts to mutate protected fields; invalid field types and malformed payloads; role escalation attempts; expired administrative PIN sessions; valid constrained state transitions; and cross-user/cross-account access.

A passing happy-path test is not sufficient for a security-sensitive rule change.

### Integration tests

Cover the full workflow across the route, service, persistence layer and resulting state. Include provider failures, duplicate callbacks, out-of-order events, concurrent requests, timeouts and recovery after partial completion.

### Regression expectations

A bug fix should include:

1. A reproducible description of the defect.
2. The failing test or a deterministic reproduction.
3. The smallest safe correction.
4. Regression coverage for the original failure.
5. Related negative-path tests.
6. Typecheck, lint, unit and relevant integration results.
7. A note identifying any migration, rules or environment change required.

## 11. API and service design standards

### Request boundaries

Every API handler should reject unsupported HTTP methods; authenticate the caller; authorise the specific action and resource; parse and validate the request body; enforce size and format limits; avoid trusting identifiers or roles supplied by the browser; apply rate limits where abuse is possible; return consistent status codes and a stable response shape; and avoid leaking secrets, raw provider payloads or internal stack traces.

### Error taxonomy

Use distinct categories for invalid input, unauthenticated request, forbidden operation, missing resource, conflict/invalid state transition, provider rejection, provider timeout/unavailable dependency, rate limit and internal failure.

Do not turn every failure into a generic success-shaped response. Preserve diagnostic context in structured server logs while returning a safe message to the client.

### Idempotency and concurrency

For any endpoint that can create or alter a financial record, define what makes two requests the same logical operation; persist an idempotency reference before or with the side effect; enforce uniqueness or transaction-based exclusion; return the original result for safe retries where appropriate; define what happens if the provider succeeds but local persistence fails; and provide reconciliation for ambiguous outcomes.

### Real-time subscriptions

Real-time listeners must be scoped to the authenticated user's permitted data. Unsubscribe on unmount and identity change. Handle loading, permission-denied, stale and error states explicitly. A real-time snapshot should not silently overwrite a newer confirmed mutation with stale client state.

## 12. UI and accessibility standards

Varban Markets uses a professional financial-product interface. UI work should support fast scanning, high information density and clear action hierarchy without sacrificing accessibility.

- Prefer consistent typography, spacing, table density and form behaviour.
- Use the existing component system before introducing a new primitive.
- Preserve keyboard navigation and visible focus states.
- Label inputs and expose validation errors to assistive technology.
- Use semantic buttons and links.
- Provide loading, empty, error, disabled and success states.
- Avoid communicating status through colour alone.
- Confirm destructive and irreversible operations.
- Keep mobile and desktop layouts functionally equivalent where the workflow is supported.
- Do not use decorative animation to obscure market or account state.
- Do not fabricate live prices, balances, execution results or account data in production UI.

### Financial display conventions

- Show currency and precision explicitly.
- Use consistent rounding rules from the domain layer.
- Distinguish indicative quotes from executable prices.
- Distinguish realised from unrealised P&L.
- Distinguish pending funds from available funds.
- Display timestamps with a clear timezone strategy.
- Never hide a material risk warning in low-contrast helper text.

## 13. Internationalisation and localisation

The root layout wires the application's internationalisation provider. The product metadata and current README indicate multilingual product intent. When adding or modifying user-facing copy:

- Use the existing translation/context mechanism.
- Avoid hard-coded copy in reusable components when the product's localisation layer owns that text.
- Keep number, date, currency and timezone formatting locale-aware.
- Do not translate provider identifiers, API enum values or persisted machine states.
- Test long translated strings and narrow mobile layouts.
- Keep fallback behaviour deterministic when a translation is missing.

## 14. Performance and reliability

Trading interfaces are latency-sensitive, but perceived speed must never override correctness.

- Avoid unnecessary client bundles and large dependency imports.
- Lazy-load heavy visualisations when practical.
- Keep server-only dependencies out of client components.
- Avoid unbounded Firestore listeners and broad collection reads.
- Paginate large histories and administrative tables.
- Use composite indexes intentionally and commit required index changes.
- Cache only data whose freshness and invalidation rules are explicit.
- Keep background work off request paths when it can be safely queued.
- Bound retries and prevent retry storms.
- Measure slow routes and expensive client interactions before optimising.
- Ensure error states do not trigger infinite re-render or retry loops.

The repository includes Vercel Speed Insights and OpenTelemetry-related dependencies. Confirm instrumentation is actually configured in the relevant runtime before relying on a metric or trace.

## 15. Deployment and release discipline

The production domain is varbanmarkets.com. Deployments are associated with the Vercel project connected to this repository.

### Release checklist

- [ ] Confirm the intended branch and commit.
- [ ] Review the complete diff, including generated files and configuration.
- [ ] Run unit tests.
- [ ] Run lint and typecheck.
- [ ] Run relevant Firestore Rules and integration tests.
- [ ] Run the production build.
- [ ] Review environment-variable changes.
- [ ] Review Firestore Rules, Storage Rules and index changes independently.
- [ ] Confirm scheduled routes remain authenticated and within execution limits.
- [ ] Verify preview behaviour using non-production accounts and test data.
- [ ] Obtain the required review/approval for financial or security-sensitive changes.
- [ ] Deploy using the approved release process.
- [ ] Verify the deployment and critical user journeys.
- [ ] Monitor logs, failed jobs, payment reconciliation and settlement queues after release.

### Production safety

Do not use production as a test environment. Do not run ad hoc data migrations, rule changes, settlement replays or balance adjustments without an approved plan, backup/recovery strategy and post-change verification.

A green deployment indicates that the deployment process completed. It does not prove financial correctness, provider connectivity, permission correctness or end-to-end workflow health.

## 16. Contribution workflow

### Branching

Use short-lived branches with descriptive names:

    feat/<domain>-<short-description>
    fix/<domain>-<short-description>
    docs/<topic>
    test/<domain>-<scenario>
    refactor/<domain>-<scope>

Examples:

    fix/ledger-idempotency
    fix/derived-settlement-retry
    feat/admin-audit-filter
    test/firestore-role-boundaries
    docs/engineering-architecture

### Commit messages

Prefer imperative, scoped commit messages:

    fix(ledger): prevent duplicate credit posting
    feat(admin): add auditable market control action
    test(firestore): cover expired admin sessions
    docs(readme): document local development and release process

### Pull request requirements

Every pull request should explain:

- **Context:** What user or operational problem is being solved?
- **Root cause:** Why does the current behaviour occur?
- **Change:** What was changed and why is this the smallest safe solution?
- **Risk:** Which financial, security, data or deployment boundaries are affected?
- **Verification:** Which commands and tests were run, and what were the results?
- **Operations:** Are new environment variables, indexes, rules, migrations, scheduled jobs or manual steps required?
- **Rollback:** How can the change be safely reverted or disabled?

Keep unrelated refactors out of financial bug fixes. Do not merge a sensitive change solely because the UI appears correct.

## 17. Observability and incident response

Operational incidents should be investigated using evidence rather than assumptions.

### Minimum diagnostic context

Where appropriate, capture correlation/request ID; route or worker name; environment and deployed commit; actor identifier in a privacy-safe form; domain record reference; provider reference where safe; state before and after the attempted transition; error category and retryability; attempt count and elapsed time.

Never log authentication tokens, PINs, service-account JSON, full identity documents or payment secrets.

### Incident workflow

1. Establish the affected environment and user journey.
2. Determine whether the failure is client-side, application-server-side, provider-side, rules-related or data-related.
3. Identify whether financial records or customer data may be inconsistent.
4. Stop or gate unsafe repeated processing if necessary.
5. Preserve evidence and relevant provider references.
6. Reconcile authoritative provider state with internal records.
7. Apply a reviewed corrective action with an audit trail.
8. Verify recovery using a controlled test.
9. Add regression coverage and update operational documentation.

Do not manually mark a financial operation successful to make a dashboard look healthy.

## 18. Senior engineer review checklist

### Correctness
- Is there one clearly identified source of truth?
- Are state transitions explicit and valid?
- Are money and precision rules consistent?
- Can duplicate or out-of-order events corrupt state?
- Is the behaviour deterministic under retries?

### Security
- Is authentication verified on the server?
- Is resource ownership enforced?
- Are privileged fields protected?
- Are secrets isolated from browser bundles?
- Are Firestore and Storage rules least-privilege?
- Are abuse and replay scenarios considered?

### Reliability
- What happens if the provider times out after processing the request?
- What happens if the database write fails after a provider success?
- Can a worker process the same item twice?
- Can an expired lease be recovered?
- Are retry limits and reconciliation paths defined?

### Operability
- Can support identify the failed operation?
- Can engineering trace the request across services?
- Are alerts tied to actionable failure conditions?
- Is there a safe replay or repair procedure?
- Can the change be rolled back without corrupting data?

### Maintainability
- Does the change reuse existing domain services?
- Are names and types meaningful?
- Are boundaries between client and server clear?
- Are tests focused on business invariants?
- Is documentation updated with the implementation?

## 19. Useful repository commands

    # Inspect current branch and working tree
    git status --short --branch

    # Update local main
    git fetch origin
    git switch main
    git pull --ff-only origin main

    # Create a feature branch
    git switch -c feat/<domain>-<description>

    # Inspect the final diff
    git diff --check
    git diff --stat
    git diff

    # Run the standard validation set
    npm run test:unit
    npm run lint
    npm run typecheck
    npm run build

    # Push a feature branch
    git push -u origin HEAD

## 20. Ownership and documentation maintenance

This README is an engineering guide, not a substitute for implementation-level documentation or an approved financial control specification.

When a change affects architecture, data ownership, permissions, environment variables, scheduled jobs, provider integrations or release procedures, update the relevant documentation in the same pull request.

Keep these sources aligned:

- package.json — actual dependencies and scripts.
- .env.example — required and optional configuration names.
- firestore.rules — Firestore authorisation policy.
- storage.rules — Storage authorisation policy.
- firestore.indexes.json — query index requirements.
- firebase.json — Firebase resource configuration.
- vercel.json — scheduled route declarations.
- Application source and tests — actual behaviour and enforced invariants.

If this README and the implementation disagree, the code and deployed configuration must be investigated; do not assume the prose is correct.

---

<div align="center">

**VARBAN MARKETS · ENGINEERING**

<sub>Build deliberately. Verify independently. Preserve financial integrity.</sub>

</div>
