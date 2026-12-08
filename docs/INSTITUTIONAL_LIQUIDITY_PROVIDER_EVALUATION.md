# Varban Markets — Institutional Liquidity Provider Evaluation & Integration Plan

**Status:** Procurement and architecture plan; not production approval  
**Legal entity supplied by business:** Varban Markets  
**CMA licence reference supplied by business:** 774  
**Licence category supplied by business:** Other / multiple licences  
**Markets in current scope:** Forex, indices, commodities, metals and stocks  
**Crypto status supplied by business:** Separate VASP authorisation / application  
**Target operating model:** Varban acts as broker and liquidity provider, operates its own client platform and API, internalises eligible flow where authorised, and connects to multiple external liquidity providers (LPs) for liquidity, hedging and market access.

> **Evidence boundary:** The legal entity, licence reference, licence description and product scope above are business-provided inputs. This document does not independently authenticate licence 774, establish the exact licence conditions, or determine that every product or execution activity is authorised. Compliance must attach the current CMA licence certificate and schedule, confirm the legal entity name and status directly with CMA, and map each product/activity to the permissions before enabling it.

## 1. Executive decision

Build a provider-neutral institutional liquidity aggregation and execution layer inside the existing Varban application. Do not replace the application or expose provider-specific APIs directly to the browser.

Varban remains authoritative for client identity, permissions, orders, execution allocations, positions, margin, client balances, ledger and audit history. External LPs provide executable prices, liquidity and hedge execution. A client trade and its external hedge are separate business events and must never be double-counted as two client trades.

The first procurement wave should approach:

1. **CMC Markets Institutional** — first multi-asset RFQ for FX and selected index, commodity and metals CFDs.
2. **LMAX Global** — specialist institutional FX/CFD liquidity and FIX connectivity.
3. **Kraken Institutional** — crypto spot/derivatives capability assessment, strictly subject to separate VASP authorisation and provider approval.
4. **Interactive Brokers** — exchange-traded equities/futures access assessment, subject to its institutional/third-party onboarding and permitted account model.

OANDA may be retained as a secondary FX/CFD comparison candidate. No provider is approved merely because it publishes an API. Provider acceptance of Varban's exact legal entity, jurisdiction, licence status, client flow, account structure and products must be obtained in writing.

## 2. Regulatory and onboarding gates

### 2.1 Business-provided licence record

| Field | Supplied value | Verification required |
|---|---|---|
| Legal entity | Varban Markets | Confirm exact registered company name, company number and contracting entity |
| Regulator | Capital Markets Authority (Kenya) | Confirm current status directly with CMA |
| Licence reference | 774 | Obtain certificate and full licence schedule; verify register entry |
| Licence category | Other / multiple licences | Replace this shorthand with every exact category and condition |
| Forex | In scope | Map to dealing/non-dealing permissions and any conditions |
| Indices | In scope | Confirm underlying legal product (CFD, future, cash index or other derivative) |
| Commodities | In scope | Confirm spot/derivative and relevant broker/market permissions |
| Metals | In scope | Distinguish spot bullion from CFDs/futures and settlement model |
| Stocks | In scope | Distinguish direct securities from stock CFDs; confirm dealing, custody and exchange access |
| Crypto | Separate VASP authorisation/application | No Kenyan client crypto service or production crypto execution until the required VASP permission is granted and effective |

### 2.2 Regulatory workstream

Compliance must produce a signed product-permission matrix containing, for each product: legal instrument classification, client type, execution capacity (principal/agent), internalisation permission, hedging permission, custody/funding responsibilities, disclosure requirements, permitted jurisdictions and licence evidence.

The VASP workstream is separate. The CBK/CMA public notice dated 13 November 2026 states that the VASP Act 2025 commenced on 4 November 2025, the VASP Regulations 2026 were gazetted on 22 July 2026, and persons providing or intending to provide virtual-asset services must apply to the relevant authority. The Regulations apply to services offered in or from Kenya, including certain active targeting of local consumers. Compliance must map Varban's intended crypto brokerage, exchange, custody, transfer, payment and derivatives activities to the relevant authority and licensing category. An application is not a licence.

Official references:
- CMA licensee directory: https://licensees.cma.or.ke/
- CMA eCitizen licensing categories: https://cma.ecitizen.go.ke/
- CBK/CMA VASP operationalisation notice: https://www.centralbank.go.ke/wp-content/uploads/2026/11/CBK-CMA-Public-Notice-Operationalisation-of-the-VASP-Regulations-2026-.pdf
- VASP Regulations 2026: https://www.centralbank.go.ke/wp-content/uploads/2026/11/The-Virtual-Asset-Service-Providers-Regulations-2026.pdf

This plan is an engineering/procurement control document, not a legal opinion. Do not infer that licence reference 774 covers every asset class or execution arrangement.

## 3. Provider evaluation

### 3.1 Candidate assessment

| Candidate | Initial asset focus | Published connectivity / capability | Evaluation position | Unresolved due diligence |
|---|---|---|---|---|
| CMC Markets Institutional | FX, indices, commodities, metals CFDs | API Direct; FIX; institutional FX Prime FX; published coverage includes 300+ FX pairs and 80+ index/commodity/treasury CFDs | **Priority 1 — multi-asset RFQ** | Kenya/entity acceptance, downstream client flow, exact symbols, order types, credit, account model, hedge permission, sandbox |
| LMAX Global | FX and selected CFDs | FIX 4.4; Java/.NET APIs; market depth; demo environment | **Priority 1 — specialist FX RFQ** | Contracting entity, Kenya acceptance, CFD coverage, balances/positions reporting alternative, order semantics, commercial minimums |
| Kraken Institutional | Crypto spot and futures | FIX 4.4, REST and WebSocket | **Priority 2 — conditional crypto** | VASP status, Kenya onboarding, allowed client flow, asset/product list, custody and fiat funding, sandbox/certification |
| Interactive Brokers | Listed equities, ETFs, futures and currencies | Web API, TWS API and FIX with separate institutional/third-party onboarding | **Priority 2 — equities assessment** | Broker/third-party model approval, permitted omnibus/allocated accounts, exchange permissions, country/product access, custody and reporting |
| OANDA | FX and selected CFDs | v20 REST and streaming; practice/live environments; institutional FIX subject to assessment | **Reserve candidate** | Broker/LP agreement vs individual account, Kenya/entity acceptance, instrument coverage, credit and account structure |

Published capability is not confirmation of Varban eligibility, executable liquidity for a requested size, or a production agreement.

### 3.2 Official provider references

- CMC Institutional: https://www.cmcmarkets.com/partners/institutional
- LMAX access and APIs: https://www.lmax.com/global/access/
- Kraken institutional API: https://www.kraken.com/institutions/api
- Kraken API documentation: https://docs.kraken.com/api/
- Interactive Brokers institutional API onboarding: https://www.interactivebrokers.com/docs/web-api/getting-started
- Interactive Brokers third-party integration process: https://www.interactivebrokers.com/docs/third-party-integrations/prospective-third-party-integrations/
- OANDA v20 API: https://developer.oanda.com/rest-live-v20/introduction/

### 3.3 Weighted scorecard

Score every provider from 0–5 with evidence attached. Do not assign assumed scores before provider responses.

| Dimension | Weight | Evidence |
|---|---:|---|
| Legal/entity/country/client-flow eligibility | 25 | Written onboarding approval and legal review |
| Instrument coverage and executable liquidity | 20 | Approved instrument schedule, depth and size tests |
| API completeness and reliability | 15 | FIX/API specifications, certification and uptime evidence |
| Execution quality | 10 | Slippage, rejection, fill ratio, latency and market-impact tests |
| Reporting and reconciliation | 10 | Executions, corrections, positions, fees and account statements |
| Counterparty, custody and credit risk | 10 | Due diligence, credit terms, safeguarding and financial review |
| Commercials and support | 10 | Spread, commission, financing, data, minimums, SLAs and support |
| **Total** | **100** | |

**Hard disqualifiers:** no written eligibility for Varban's exact model; no reliable unique order/execution identifiers; no usable execution reports or reconciliation evidence; no enforceable incident/escalation process; unacceptable custody/credit exposure; or missing regulatory permission.

### 3.4 Institutional RFI checklist

Send each candidate the same RFI and request written answers to:

1. Will you onboard Varban Markets, legal entity and licence reference as supplied, subject to documentary verification?
2. Do you permit a licensed broker/liquidity provider to route client-originated flow, internalise eligible client flow and hedge residual/net exposure with you?
3. Do you support principal-to-principal, agency, give-up, prime-of-prime, omnibus or allocated models? State exactly which are available.
4. Which asset classes, instruments, regions and client types are supported?
5. What are the FIX version, message profile, REST/WebSocket APIs, market-data depth and session limits?
6. Which order types, time-in-force policies, partial fills, cancel/replace, rejects, corrections and trade busts are supported?
7. What executable quote ID, timestamp, validity and depth fields are provided?
8. How are positions, margin, balances, fees, financing and end-of-day statements reported?
9. What are the demo/UAT, certification, production approval and credential issuance steps?
10. What are the country restrictions, client-flow restrictions, capital/credit requirements and contractual termination rights?
11. What are all costs: spread, commission, financing, market data, platform, connectivity, minimum monthly revenue and inactivity charges?
12. What are the operational SLAs, maintenance windows, incident contacts, disaster recovery and data-retention terms?

## 4. Target architecture inside the existing repository

### 4.1 Existing foundation

The current repository already contains:
- `src/app/lib/server/trading/execution-venue.ts` — provider-neutral venue interface and registry.
- `src/app/lib/server/trading/live-order-core.ts` and related orchestration — server-side order validation and fail-closed gates.
- `docs/HYBRID_EXECUTION_SAFETY.md` — internal matching and external hedging target model.
- `docs/LIVE_STANDARD_EXECUTION.md` — live execution readiness and known gaps.
- PR #176 — draft hybrid execution safety work; keep it separate and do not merge as part of this plan.

The current venue contract is intentionally narrow: FOK plus atomic bracket-order capability. Do not weaken its guarantees to accommodate an LP that cannot support them. Instead, introduce explicit, typed capability profiles and order-policy translation. If an LP cannot satisfy a required policy, reject or route to a separately approved policy path; never silently downgrade protection.

### 4.2 Service boundaries

Keep all LP credentials and network connectivity server-side.

| Module / service | Responsibility |
|---|---|
| Provider registry | Approved provider, legal approval, lifecycle state, region, asset and instrument capabilities |
| Provider adapters | Provider-specific FIX/REST/WebSocket session and message translation |
| Market-data normaliser | Executable bid/ask, depth, timestamps, quote IDs, source and stale/crossed-feed detection |
| Instrument catalogue | Canonical Varban symbol mapped to each provider symbol and contract specification |
| Liquidity aggregator | Provider quote collection, eligibility and health filtering |
| Internal execution | Persistent eligible order book, price/time allocation, self-trade prevention and allocation audit |
| Exposure/hedge manager | Net exposure calculation, hedge intent creation, provider allocation and hedge lifecycle |
| Execution router | Deterministic policy-based internalise/externalise/hedge decision |
| Risk engine | Client, instrument, asset class, venue, counterparty and platform limits |
| Settlement | Idempotent execution processing, position/margin updates and balanced ledger postings |
| Reconciliation | Provider order/fill/position/fee/balance comparison and exception workflow |
| Surveillance/audit | Immutable decision, quote, order, fill, hedge, override and operator event history |

### 4.3 Order and hedge separation

Maintain distinct identifiers and lifecycles:
- Client order ID and client execution allocation.
- Internal match ID and both matched client order IDs.
- Hedge intent ID and hedge allocation.
- Provider order ID and provider execution ID.
- Settlement journal ID and reconciliation case ID.

An external hedge is not another client order. A single client order can be partially internalised and partially hedged; an aggregate hedge can cover multiple client allocations. Persist allocation lineage so finance and compliance can reconstruct the relationship.

### 4.4 Routing decision policy

Apply in this order:

1. Legal/product/account eligibility.
2. Instrument and session eligibility.
3. Quote freshness, integrity and executable status.
4. Available depth and quantity.
5. Client and platform risk limits.
6. Internal net exposure and approved internalisation policy.
7. Provider health, credit and concentration limits.
8. Measured execution quality and all-in cost.
9. Deterministic provider selection and recorded reason.

Do not route to a provider outside its approved instrument/country/client-flow schedule. If no eligible path exists, reject or hold safely; do not use chart data or indicative prices as execution.

## 5. Data model and Neon authority

The project target is Neon PostgreSQL as the authoritative application database. Firebase Authentication remains the identity provider; Firestore/Realtime Database are not to become new authoritative execution stores. Before implementing provider persistence, verify the current Neon migration/cutover state and use the existing database conventions. Do not create a parallel source of truth.

Proposed logical records (adapt names to existing schema after inspection):

- `execution_providers`: provider identity, approval state, legal entity, regions, capabilities, limits.
- `provider_accounts`: external account identifiers, currency, account model and status; never store secrets here.
- `provider_instruments`: provider symbol, canonical symbol, contract size, tick/lot precision, sessions and expiry.
- `provider_sessions`: session health, heartbeat, disconnect and recovery events.
- `provider_quotes`: quote source, bid/ask, depth, quote ID, source timestamp and receipt timestamp.
- `execution_orders`: Varban order intent and lifecycle.
- `provider_orders`: external order IDs and provider status.
- `execution_fills`: individual fills, corrections and bust references.
- `internal_matches`: both client orders, allocation quantities, price and matching-rule version.
- `hedge_intents` / `hedge_allocations`: net exposure and mapping to client exposure.
- `positions`: authoritative client positions.
- `ledger_entries`: immutable balanced financial movements.
- `provider_reconciliations`: statement batch, totals, breaks and resolution.
- `risk_events`: rejected orders, breaches, overrides and kill-switch events.
- `execution_audit_events`: actor, event, correlation ID, timestamp and before/after metadata.

Financial invariants:
- Persist the client order intent and idempotency key before external submission.
- Use an outbox/work queue so a committed order intent cannot be lost between Neon and provider dispatch.
- Never hold a database transaction open during a network call.
- Use deterministic unique constraints for client idempotency keys and provider execution IDs.
- Apply each fill, position change and balanced ledger posting exactly once in a Neon transaction.
- Ambiguous provider outcomes remain unresolved pending status lookup/reconciliation; do not blind retry.
- Corrections and busts create linked reversal/adjustment entries; do not overwrite historical ledger entries.
- Keep provider cash and collateral separate from client liabilities and Varban's own capital.
- Do not migrate old demo balances or historical demo trades into live accounts. Retain only legally/financially required records under the approved retention policy.

## 6. Adapter contract and capability model

Extend the existing `ExecutionVenue` contract through a backward-compatible design. The interface must represent actual provider support rather than assume every provider supports FOK and atomic bracket orders.

Capability areas:
- Market data: executable quote, depth, quote validity and subscriptions.
- Order entry: market/limit/stop, FOK/IOC/GTC/GTD, reduce-only and bracket support.
- Lifecycle: acknowledge, partial fill, cancel/replace, reject, expire, correct and bust.
- Reporting: order lookup, execution history, positions, margin, account snapshot and statements.
- Operations: session health, reconnect, rate limits, maintenance and circuit breaker.

Each provider adapter must:
- Authenticate using server-only secrets/certificates and IP allowlisting where supported.
- Validate provider messages against schemas and expected session/account.
- Translate provider statuses into a canonical internal lifecycle without losing raw payload references.
- Preserve provider order and execution identifiers.
- Handle duplicate/out-of-order events and reconnect replay.
- Enforce request timeout and bounded retry rules.
- Expose explicit unsupported capability errors.
- Emit structured, redacted audit events.

## 7. Sandbox and certification test plan

Run the common adapter certification suite against each provider's official demo/UAT environment. A public market-data sandbox is not evidence of executable order testing.

| Area | Scenarios | Pass criteria |
|---|---|---|
| Session | logon, heartbeat, disconnect, reconnect, sequence gap, credential expiry | recover without lost/duplicated order state |
| Quotes | stale, crossed, out-of-order, missing depth, invalid precision | invalid quote cannot be selected |
| Orders | accepted, rejected, partial fill, cancel, replace, expiry | canonical lifecycle and remaining quantity correct |
| Ambiguous outcomes | timeout after send, lost acknowledgement, reconnect replay | status lookup before retry; no duplicate order |
| Fills | duplicate, out-of-order, corrected, busted execution | exactly-once financial effect with traceable adjustment |
| Risk | margin breach, exposure cap, concentration cap, stale price | rejected before submission or halted per policy |
| Hedging | aggregate netting, partial hedge, hedge reject, residual exposure | lineage and residual exposure remain correct |
| Reconciliation | missing/duplicate fill, fee mismatch, position mismatch, statement delay | break detected, owned and resolved with evidence |
| Security | invalid key, wrong account, replay, malformed payload, rate limit | fail closed; no credential or client data leakage |
| Resilience | provider outage, worker restart, database failover, kill switch | safe recovery; no blind replays or unbounded exposure |

Market-specific cases:
- FX: pair precision, rollover, swap/financing, holidays and weekend gap.
- Indices: cash index vs futures/CFD, session and contract multiplier.
- Commodities: expiry, delivery restrictions, contract roll and trading breaks.
- Metals: spot vs CFD vs futures, unit conversion and financing.
- Stocks: exchange sessions, lot size, corporate actions, dividends, halts and settlement.
- Crypto (only after authorisation): 24/7 session, asset network, custody, funding, liquidation and venue maintenance.

## 8. Risk controls and production operations

Mandatory controls:
- Global, asset-class, instrument, account and provider kill switches.
- Separate halt-new-risk from cancel-orders and risk-reducing close paths.
- Client and platform gross/net exposure limits.
- Counterparty credit, margin and concentration limits.
- Max order size/notional, order rate and open-order limits.
- Price-band, max spread, stale quote, depth and slippage limits.
- Self-trade and prohibited-account relationship prevention.
- Daily loss, drawdown, margin utilisation and negative-balance protection.
- Circuit breakers for provider latency, rejects, feed degradation and disconnects.
- Independent monitoring of hedge ratios and unhedged exposure.
- Manual exception queues with maker/checker approval for sensitive resolutions.
- Immutable audit trail and alerts for overrides, repeated rejects and reconciliation breaks.

Kill-switch behaviour must be explicitly tested. A global or provider halt blocks new risk; cancellation and risk-reducing close must follow a separate, reviewed policy. Do not assume a close is always safe if the provider is disconnected or the position cannot be identified.

## 9. Production readiness gates

No live LP route can be enabled until all gates pass:

1. **Legal:** licence 774 and exact schedule authenticated; product/territory/client-flow matrix signed by Compliance; crypto excluded until VASP permission is effective.
2. **Counterparty:** signed agreements, approved legal entities, account model, credit limits, instruments, fees and operational SLAs.
3. **Technical:** adapter certification passed; security review; quote and order lifecycle proven; secrets stored in deployment secret manager.
4. **Risk:** independent limits, exposure/hedge controls, kill switches and incident runbooks tested.
5. **Finance:** balanced ledger, funding/collateral mapping, daily reconciliation, breaks workflow and sign-off.
6. **Operations:** monitoring, alerts, on-call support, backups, recovery and change controls.
7. **UAT:** trading, compliance, risk, finance and operations sign-offs for each provider and market.
8. **Release:** limited instrument allowlist and low exposure caps; explicit production approval; monitored staged rollout.

Production secrets must be provisioned directly in the approved secret manager (for example, Vercel sensitive environment variables) by an authorised operator. Never commit credentials or paste them into issues, source code or chat.

## 10. Repository implementation sequence

Do not implement all providers at once. Work in reviewable, independently testable pull requests.

### PR A — Provider registry and capability schema
- Add typed provider identity, lifecycle, legal approval and capability models.
- Add instrument/provider mapping and validation.
- Add configuration validation and tests.
- Default every provider to disabled/unapproved.
- No network adapter and no live trading change.

### PR B — Market-data adapter boundary
- Add normalised executable quote and depth types.
- Add quote freshness, source timestamp and crossed/stale-feed guards.
- Add provider health and circuit-breaker interface.
- Unit and contract tests using fixtures only.

### PR C — First LP sandbox adapter
- Select CMC or LMAX only after written acceptance and test credentials.
- Implement sandbox FIX/session or supported API adapter.
- Persist order acknowledgements and execution reports through the existing server boundary.
- No production credentials; no live route.

### PR D — Durable order dispatch and event processing
- Neon transaction + outbox, worker lease/retry policy and idempotency constraints.
- Provider event inbox/deduplication and replay handling.
- Crash/timeout/restart integration tests.

### PR E — Internal order book and hedge allocation
- Persistent order book, price-time priority, self-trade prevention and atomic allocation.
- Separate client allocations from hedge intents.
- Add exposure netting and residual hedge workflow.
- Concurrency and race-condition tests.

### PR F — Settlement and reconciliation
- Atomic fill/position/ledger settlement in Neon.
- Provider statements, positions, fees and correction reconciliation.
- Exception queue, maker/checker resolution and audit events.
- Prove no duplicate financial effect under replay.

### PR G — Crypto and equities adapters
- Separate PR per provider and product family.
- Crypto remains disabled pending VASP authorisation.
- Equities remain restricted to the instruments and custody/settlement model contractually approved.

### PR H — Production readiness
- Security review, penetration testing, provider certification, UAT, risk drills, finance reconciliation evidence and formal release approvals.
- Keep all live execution feature flags disabled until this PR is approved.

## 11. Acceptance criteria

- No provider can become routable from a client-side value or a simple environment variable alone.
- Every routable provider has a Compliance-approved record, signed agreement, instrument allowlist and production readiness evidence.
- Client order, internal match, hedge intent, provider order, provider execution and ledger journal can be traced end-to-end.
- Replaying any provider message does not create a second financial effect.
- An ambiguous submission is looked up and reconciled before any retry.
- Provider failure cannot trigger unapproved fallback.
- Reconciliation detects missing, duplicate, corrected and fee-mismatched executions.
- Neon is authoritative for application and financial state; Firebase remains authentication-only under the project migration requirements.
- No historical demo balance/trade state is copied into live accounts.
- All live routes remain disabled until the documented approvals are complete.

## 12. Current status and immediate actions

| Work item | Status |
|---|---|
| Existing provider-neutral venue interface | Present |
| Existing fail-closed live execution gates | Present |
| Hybrid execution safety foundation | Present in repository |
| Draft PR #176 | Open; not merged |
| Concrete institutional LP adapter | Not present in reviewed main-branch docs |
| Persistent production order book | Not established by reviewed main-branch docs |
| Neon transactional execution/ledger settlement | Must be verified against current migration state before implementation |
| Automated LP reconciliation worker | Not established by reviewed main-branch docs |
| Provider onboarding / written Kenya eligibility | Not supplied |
| Licence 774 certificate and schedule | Not supplied for independent verification |
| Crypto VASP authorisation | Supplied as application/separate authorisation status; not treated as approved |

Immediate sequence:
1. Compliance attaches and verifies licence 774 certificate/schedule and signs the product-permission matrix.
2. Institutional team sends the RFI to CMC, LMAX, Kraken and IBKR.
3. Engineering reviews the current Neon migration branch and execution PR #176 together before selecting implementation dependencies.
4. Select one FX/CFD LP based on written eligibility and sandbox access; do not select solely by published marketing coverage.
5. Start PR A (provider registry/capability schema) with every provider disabled by default.

**No live-money switch, production provider credential, client balance, historical demo record or Firebase data is changed by this plan.**
