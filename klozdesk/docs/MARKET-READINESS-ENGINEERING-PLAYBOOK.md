# Klozdesk Market-Readiness Engineering Playbook

**Version:** 1.0  
**Prepared:** 2 December 2026  
**Audience:** Engineering, product, security, operations and pilot delivery  
**Status:** Implementation specification, not a production-readiness certification  
**Repository baseline:** Existing Klozdesk application as reviewed on this date

## 1. Purpose and how to use this document

Turn the current working demonstration and controlled-pilot foundation into a dependable commercial product. This is a delivery playbook: it identifies what exists, the missing services and controls, the dependencies that must be supplied, and evidence required before release.

The document does **not** implement the proposed services, configure providers, change pricing, or authorize a production launch. Proposed tables, endpoints, service choices, limits and operational targets below are specifications to implement and validate, not claims about deployed capabilities. Assign a named owner and tracked engineering issue to every release requirement.

Use this together with the repository's root `AGENTS.md`, module instructions, `roadmap.md`, source code and tests. Earlier PRD and QA documents are historical evidence; some describe superseded scope, currencies or demo configurations. In particular, the old USD billing QA is not the current catalog. Resolve discrepancies against current code and explicit product decisions, and update release evidence rather than silently relying on old checkmarks.

### Product contract that engineering must preserve

- Klozdesk supports organisations with complex, multi-stage B2B sales and handoffs. Nigerian solar/EPC is a pilot example, not a hardcoded industry boundary.
- Navigation is work-led: Today, Deals, Capture, Review, Money & Team, Integrations and Settings, with account-private Support.
- Specialised agents prepare internal work autonomously once production execution exists. Customer messages and writes to external systems require a person's approval of the exact action, then execution by the authorised agent.
- Raw evidence, proposed changes and approved facts are different records and states. AI output never silently becomes an approved fact.
- Every meaningful approved change has attributable review history. Dispute/rollback creates a new reviewable proposal, not erased history.
- Subscription pricing uses NGN. The current billing experience is illustrative and does not charge customers or create paid entitlements.
- Guided demo records remain disposable, isolated and excluded from customer records, analytics, jobs, integrations and revenue totals.
- An animation, copied draft, connection setup screen or provider acceptance is never evidence of background work, successful sending or delivery.

## 2. Current foundation versus required production work

This baseline is repository-backed, not a fresh audit of every deployed service or provider account.

| Area | Existing foundation | Required before representing it as production-ready |
| --- | --- | --- |
| Application | Modular original CRM built from `klozdesk/`; TanStack Start API and support surfaces | Reproducible CI, compatibility checks, deployment smoke tests, production domain and release controls |
| Identity | Cloud authentication, HttpOnly session cookie, password controls and account closure | Remove permissive demo identity behaviour; verified email; abuse controls; session revocation and recovery QA |
| Collaboration | Owner-based workspace identity, membership roles, invitations, revision-checked shared saves and attributable reviews | Production invitation delivery, strict identity binding, role matrix tests, ownership lifecycle and revocation of pending work |
| Deal workflow | Capture, citations, review/sign-off, conflicts, dispute, approved facts, stage history and outbound staging | Durable backend orchestration, exact-action approval binding and end-to-end delivery evidence |
| Ingestion | Hashed/revocable intake keys, external-ID deduplication and `/api/public/ingest`; member-mediated Capture | Provider callbacks, attachment pipeline, atomic replay/quota enforcement, routing and autonomous proposal preparation under policy |
| AI | Evidence-to-field suggestions and account-private AI support | Evaluations, budget control, durable runs, model/version logging, adversarial testing and failure handling |
| Agent interface | Specialised agent activity derived from workspace records, with optional characters | Real persisted jobs, leases, retries, permissions, execution logs and truthful live status |
| Integrations | Directory and setup states for email, WhatsApp and CRMs; intake link usable | Real registrations, credentials, per-member/workspace authorisation, token renewal and certified adapters |
| Today | Approved-exposure pipeline health and isolated Guided demo | Production telemetry, documented denominators, freshness and adoption measurement; no invented ROI |
| Notifications/support | In-app work visibility and account-saved support; human escalation draft | Durable notifications, verified sender, dispatch evidence, human assignment and published support commitments |
| Privacy | Scoped exports, explicit cleanup/deletion, closure protections, local draft controls | Complete retention inventory, processor contracts, backup/deletion policy, vendor cleanup and request operations |
| Billing | NGN catalog, usage visibility, simulated subscription/invoice history | Payment integration, signed callbacks, ledger, reconciliation and server-side entitlements if launching paid plans |
| Quality | Unit/component tests and browser QA scripts; latest recorded milestone reports 171 tests | Fresh production-mode auth/provider/security/load/restore tests; historical counts are not a release pass |

### The most important blockers

1. Demo login behaviour cannot be the identity system for real customers.
2. The visible agents are not yet independent durable background executors.
3. Email, WhatsApp and CRM directory entries are not live integrations merely because their screens exist.
4. Customer sending and human-support alerts need a verified delivery path and outcome tracking.
5. Billing simulations are not a payment or subscription entitlement system.
6. Backup restoration, production load, operational alerts and incident response need evidence, not assumptions.

## 3. Release scope and rollout policy

Two valid commercial boundaries exist; choose and publish one before customer onboarding.

**Controlled manual-first pilot:** strict identity and tenancy, manual Capture, reviewed facts, copyable approved drafts, operational support, privacy and recovery are mandatory. Explicitly leave unconnected services unavailable. No claim of live autonomous ingestion, external execution or paid subscription management.

**Connected commercial release:** everything in the controlled pilot plus at least one production inbound path, a durable agent pipeline, a verified human-approved external action and its reconciliation path. Other providers remain feature-gated until separately certified. Paid plans additionally require the billing gate in section 13.

Do not delay a safe manual-first pilot solely to build every CRM. Do not market the connected product until its external execution gates pass. Pilot terms must state supported channels, limitations, data processing, support hours and payment status.

## 4. System architecture and boundaries

### Preserve the existing application structure

- Source UI: `klozdesk/template.html`, ordered feature modules in `klozdesk/modules/order.json`, and shared design layers.
- Generated UI: `public/app/`, regenerated using `node klozdesk/build.mjs`; never hand-edit generated output.
- Application APIs and support routes: `src/routes/` using TanStack Start.
- Domain validation and shared policy: `src/lib/klozdesk-*.ts`, pure workflow/model modules and their tests.
- Database change evidence: `drizzle/migrations/` and existing schema material. Apply schema changes through the project's managed migration workflow; do not independently alter managed schema/configuration files or manually patch a live database.
- Test sources: `src/test/`, browser scripts in `klozdesk/tests/`, QA documents in `klozdesk/docs/`.

### Target execution flow

```text
Authorised human / provider webhook / consented uploaded evidence
                |
         Authenticated boundary
         validation + tenant resolution + replay/abuse protection
                |
         Durable evidence + transactionally recorded event
                |
         Queue / event-triggered job dispatcher
                |
         Intake -> Extraction -> Follow-up / Outreach / CRM preparation
                |
         Proposed fields / internal tasks / exact external-action draft
                |
         Human review + role/risk policy + version binding
                |
         Reauthorised executor -> provider
                |
         Provider response + verified callbacks + reconciliation
                |
         Immutable audit / truthful UI / scoped notifications
```

**Trust boundaries:** browser, application server, database, external provider, AI processor and human support are distinct. Browser-supplied user IDs, roles, actor names, approval status and tenant IDs are claims to verify, not authority.

**New application-internal operations:** prefer `createServerFn`. Preserve the existing CRM `/api/*` compatibility contract until an explicitly tested migration replaces it. Existing support uses the verified cookie session; do not accidentally introduce a separate, conflicting login state. If adopting bearer-protected server functions, register the required client authentication middleware and test both browser and server-side access paths.

**External webhooks, OAuth callbacks and scheduled HTTP work:** TanStack server routes under `/api/public/*`, authenticated inside each handler. This prefix bypasses the hosting sign-in wall; route placement is not authorisation. Do not introduce a separate edge-function architecture for app-internal operations.

**Runtime compatibility:** use bundled, edge-compatible code and Web APIs. Do not depend on persistent local files, native media binaries, browser automation, subprocesses or an always-running server process in request handlers. Large media processing goes through an authorised external service. Bound provider/database outbound concurrency to the platform-supported budget, currently six concurrent requests awaiting response headers per invocation. Validate runtime behaviour on the deployed environment, not only the local development server.

## 5. Cloud environments, services and ownership

Preview and published app currently use the same backend instance. Publishing is not environment isolation. Do not connect live customer mailboxes, run destructive QA or test real payments against a shared demo/customer database.

| Service | Requirement / chosen direction | Owner | Provisioning dependency |
| --- | --- | --- | --- |
| Hosting/API | Keep managed TanStack Start hosting; HTTPS custom domain; production smoke tests | Platform | Domain ownership, release access and runtime limits verified |
| Database/auth | Keep Lovable Cloud; isolate demo/test from production data; RLS everywhere | Backend/security | Confirm supported separate project/environment arrangement and backup plan |
| Private evidence storage | Private object storage, short-lived authorised access, scanning/quarantine | Backend | Storage limits, retention, region and scanner vendor |
| Job execution | Durable database job/outbox state plus event-triggered dispatcher; managed queue if provisionable | Backend/platform | Prove delivery, wake-on-enqueue, leases and retry scheduling in supported hosting |
| AI | Existing Lovable AI gateway; approved model and transcription service | AI/backend | Model availability, processing terms, quotas and cost visibility |
| Transactional email | Verified sender for verification, invitations, support alerts and permitted reminders | Platform/support | Owned domain, provider account, DNS and suppression handling |
| User email | Gmail/Outlook delegated OAuth for actual member mailbox use | Integrations | Provider registration/verification and smallest scopes |
| WhatsApp | Official WhatsApp Business API, shared workspace account | Integrations | Business/number setup, template approval and consent rules |
| CRMs | Certified adapters for chosen pilot CRM, then remaining providers | Integrations | Sandbox, vendor app approval, mappings and user consent |
| Payments | NGN-capable provider chosen after account/recurring-billing checks | Billing | Nigerian business eligibility, onboarding, commercial/legal approval |
| Observability | Redacted structured logs, error reporting, metrics, trace correlation and uptime alerts | Platform | Alert destinations, retention and access controls |
| Human support | Account-private issue handling and dispatch to `support@klozdesk.com` | Support | Sender setup, inbox/ticket workflow, staffing and coverage |

No service selection above means it is already provisioned. Evaluate supported managed integrations before custom credential handling. Store private keys only in project Secrets or approved server-side credential storage, never in source, browser bundles, logs or documentation. Do not request inaccessible managed database/service-role credentials from the team.

Deliver an environment inventory recording service owner, region, data classification, sandbox/live mode, renewal dates, quotas, spend controls, credential rotation procedure and incident contact. Do not put secret values in that inventory.

## 6. Identity, sessions and access control

### Identity hardening

Inspect `src/lib/klozdesk-session.server.ts`, `src/routes/api/login.ts`, `signup.ts`, password routes and account controls. Remove demo credential transformations and auto-create-on-login from the production path. Account passwords must be checked by the auth service; wrong credentials must never become a successful login. Turn off automatic email confirmation for customer accounts and make reset/verification delivery work on the real domain. Keep leaked-password protection enabled; do not weaken it for production.

Current demo normalisation changes arbitrary login labels and short passwords, and login tries account creation after a failed sign-in. This does **not** mean any password opens an existing account: the auth service still checks the stored password. Replace normalisation consistently across signup, login, password update/reset and password-confirmed deletion; migrating existing demo identities requires an explicit reset/offboarding plan.

Any retained demonstration must use separate disposable identities/data or the isolated Guided demo, never a production password bypass. Verify email ownership before relying on email invitations; a claimed address is not identity proof. Social login is optional, but if added it must use registered providers, same-origin callbacks and safe account linking.

### Session and request requirements

- Retain HttpOnly, Secure cookies. Review SameSite policy separately for iframe preview and the production first-party domain; the current preview-compatible `SameSite=None` needs explicit CSRF defence.
- Current mutation protection requires JSON content type. Production must additionally validate trusted Origin where applicable and use a CSRF token or equivalent verified same-origin mechanism for cookie-authenticated mutations. JSON alone is not a complete CSRF programme.
- Use exact CORS allowlists when cross-origin browser access is necessary; no wildcard credentialed CORS. Server-to-server webhooks should not depend on browser CORS.
- Verify sessions and current membership on every read, mutation, export, subscription operation and job execution. Reject closed accounts and removed members, including stale sessions and realtime subscriptions.
- Audit `/api/realtime-token`: it intentionally exposes an account access token to browser code for realtime, despite the session cookie being HttpOnly. Minimise token lifetime/exposure, never persist or log it, prove RLS/channel scope, and evaluate a narrower realtime access design. HttpOnly alone does not mean every account token stays out of JavaScript.
- Step-up authentication for destructive deletion, ownership changes, credential administration and sensitive billing actions. Specify idle/absolute expiry and revocation policy, with working sign-out and recovery.
- Apply durable, shared rate limits to signup, login, reset, invitation creation, support, suggestions, ingest and provider execution. Do not rely on per-process memory in serverless hosting.
- Use generic auth/recovery responses where possible to reduce account enumeration; log redacted abuse signals without leaking passwords or tokens.
- Review XSS and supply-chain exposure in the generated CRM and support renderer. Encode untrusted text, sanitise any supported rich content, deploy tested CSP/security headers, inventory external scripts/fonts, and prevent provider/AI text from becoming executable markup. Roll out CSP without silently breaking the existing generated UI.

### Permission matrix to certify

| Actor | Required authority boundary |
| --- | --- |
| Owner | Team/source administration, financial threshold, workspace settings and destructive workspace controls; step-up where required |
| Manager | Deal/field management and eligible review/sign-off under server policy; no owner-only configuration |
| Finance | Eligible financial reviews under shared policy; role is not evidence that a customer payment settled |
| Rep | Capture, proposals and only eligible approvals/actions; cannot bypass high-risk/finance sign-off |
| Agent | Narrow service identity executing a workspace-authorised job; never assumes owner's unlimited authority |
| Support | Account-private support records; no automatic access to workspace deals or provider tokens |
| External caller | Only the specific signed callback/intake capability it presents; never general workspace access |

`src/lib/klozdesk-rules.ts` remains the approval authority shared with the UI. Default financial sign-off is currently NGN 50,000,000 and owner-configurable. Do not replace it with an unrelated fintech example. Test threshold boundaries and actual role behaviour against this source.

Existing membership grants workspace collaboration, not a proven assignment-level confidentiality model. If buyers require reps to see only assigned deals, implement and test that model across reads, projections, evidence, exports, search, notifications and agents before promising it.

**Acceptance evidence:** two-tenant denial tests; wrong-password and unverified-email tests; expired/reset/revoked sessions; role changes during approval; closed-account stale tokens; cookie CSRF attacks; API and database-level permission tests; no secrets in client assets.

## 7. Data model, integrity and migration specification

### Preserve these existing concepts

Existing schema includes workspace JSON, memberships/invitations, intake keys/events, trigger-maintained deal projections, settings/billing records, closed-account markers and account-private support conversations. Workspace identity is the owner's UUID today. Do not silently substitute a new tenant key or assume unrestricted creation of additional owned workspaces.

Repository SQL migrations are the meaningful schema evidence; `drizzle/schema.ts` is currently an empty scaffold, not a complete schema definition. Validate a fresh database from the managed migration history and inspect deployed policies separately. Current workspace writes have a 1 MiB request cap; full-document saves and a shared row lock impose size/contention limits that load testing must quantify.

The revision-checked workspace save and immutable, server-attributed review history are compatibility contracts. Keep `deal_records` read-only as a projection until an approved migration explicitly changes the source of truth. Avoid dual writing to JSON and normalised records without transactional reconciliation.

### Proposed durable entities (not deployed by this document)

| Entity | Minimum fields / constraints |
| --- | --- |
| `integration_connections` | Workspace, member when applicable, provider/external account ID, scopes, credential reference, credential version, connection state, expiry, last verified status and disconnect timestamp |
| `evidence_objects` | Workspace, source/provider event, authenticated actor where known, original content hash, object reference, MIME/size, consent provenance, timestamp, quarantine/processing state and retention policy |
| `agent_runs` / `agent_jobs` | Workspace, agent type, initiating actor/event, unique intent key, input/version references, state, scheduled/retry time, lease owner/expiry, attempt count, output references and redacted failure code |
| `action_drafts` | Workspace/deal, action type, exact recipient/target/body/attachment references, approved-fact and quote versions, payload hash, expiry and current state |
| `action_approvals` | Draft/hash, approving authenticated actor, role/policy version, decision/time, expiry and invalidation reason; immutable decisions |
| `outbox_events` | Transactionally inserted event ID, workspace, aggregate/version, event type, bounded payload reference, dispatch status and attempts |
| `delivery_attempts` | Action/intent, provider/idempotency key, provider operation ID, attempt/result timestamps, response classification and reconciliation state |
| `notifications` / `support_handoffs` | Recipient account, scoped issue/action reference, channel, dispatch/read state, deduplication key and provider evidence |
| `usage_events` | Tenant/member scope as appropriate, measured operation, units, period, source event ID, demo flag and billing eligibility |
| `subscriptions` / `billing_events` | Real provider customer/subscription references, NGN amount in minor units, period/status, verified event ID, effective entitlement and reconciliation state; separate from demo billing |

Every tenant-owned entity needs an explicit workspace key, indexes on access paths, RLS and grants. Account-private entities need a verified account owner instead. Put application tables/functions in `public`; avoid modifying managed auth/storage/internal schemas. Use plain user UUIDs or permitted public profile references according to managed schema rules. Authorisation functions must bind to the authenticated caller, fix their search path, and narrowly grant execution.

### Integrity requirements

- Unique constraints enforce `(workspace, provider, external_event_id)` replay deduplication and action intent idempotency where applicable.
- Store immutable original evidence; corrections and redactions are separate events with authorised provenance.
- Use UTC timestamps in storage; display local dates deliberately. Preserve currency and precise numeric semantics; NGN financial amounts use integer minor units in billing, never binary floating-point charge math.
- Attach schema/policy/model versions to durable decisions and jobs. Missing legacy `fieldDefs` continues to follow legacy compatibility rules.
- Validate custom fields, source sizes, arrays and revisions at API and database boundaries; bound all growing queries with pagination and count separately.
- Concurrent acceptance/approval/dispatch must use transactions, row locks or compare-and-swap. No client-authored review identity.
- Outbox event creation belongs in the same transaction as the state it announces. No success notification before commit.

### Migration delivery

For each change: managed migration, RLS/grants tests, backfill plan, compatibility/read strategy, validation totals, feature flag, deployment order and rollback/forward-fix procedure. Test upgrades from real legacy shapes using sanitised fixtures. Restore a backup in a non-production environment before destructive migrations. Do not “roll back” by deleting accountable history or restoring an old backup over newly committed customer work.

Normalise append-only evidence/jobs/actions first. Only replace workspace JSON when measured payload size, contention or query cost justify it. Benchmark expected pilot data and document supported limits before committing to a larger schema rewrite.

## 8. API contracts and external callback security

### Existing compatibility surfaces

| Surface | Role |
| --- | --- |
| `/api/signup`, `/api/login`, `/api/logout`, password routes | Identity/session lifecycle |
| `/api/workspace` | Membership-scoped read and revision-checked shared write |
| `/api/team` | Membership, batch invites, private inbox acceptance/decline and code fallback |
| `/api/ingest` | Authenticated intake management |
| `/api/public/ingest` | External bearer-key evidence intake |
| `/api/suggest` | AI-supported Capture suggestions, not approvals |
| `/api/settings`, `/api/account`, `/api/billing` | Settings/account and illustrative billing commands |
| `/api/export`, `/api/personal-export` | Scoped exports |
| `/api/realtime-token` | Session-authorised realtime access |
| Support server functions and `/api/support/chat` | Account-private support operations and AI response |

Publish an OpenAPI or equivalent machine-readable specification from verified handlers. Include request/response examples with synthetic data, permissions, revision semantics, maximum sizes, rate limits, idempotency guarantees and error codes. Do not claim proposed paths are already callable.

### Proposed new contracts

- Public provider-specific signed webhook/callback routes under `/api/public/`.
- Authenticated functions for connect/disconnect, job reads, action preview, approval/rejection and authorised execution requests.
- Authenticated export/deletion request status for asynchronous large operations.
- Managed scheduler-authenticated callbacks for due actions/reconciliation when needed.
- Minimal public health response without tenant, credential or internal configuration data.

For mutations, define stable machine-readable error codes and a redacted correlation ID. Distinguish unauthenticated (401), forbidden (403), invalid input (400/422), stale revision (409), unsupported/expired action, rate limit (429 with retry guidance), temporary dependency failure and unknown external outcome. Do not return stack traces or raw provider secrets.

**Idempotency contract:** a repeated key with the same canonical payload returns the existing intent/result; the same key with a different payload is rejected. Tenant scope is part of the key. Persist before processing and bound retention according to replay windows. An intake acknowledgement means durably received, not extracted, approved or sent.

Current public intake declares a 64 KB request limit and per-key quotas of 30/minute and 2,000/day. Counting then inserting in separate operations is not atomic quota enforcement, and reading the full body before rejection does not bound memory consumed by an oversized request. Replace these with bounded request reading/upstream enforcement and transactional/shared quota reservation; retain or deliberately version the documented customer limits. Test concurrent duplicates and quota bursts at the database boundary.

**Webhook requirements:** verify signature over raw bytes, check signature length before constant-time comparison, enforce provider timestamp/replay rules, validate payload, resolve tenant from verified connection metadata, durably record/deduplicate, then acknowledge quickly. Handle duplicates and out-of-order status events. Never trust a webhook's arbitrary workspace ID. Media fetches must block SSRF, redirects to private networks, oversized downloads and unapproved hosts.

## 9. Production ingestion, media and consent

### Supported paths and dependencies

1. **Typed/manual debrief:** preserve as reliable fallback, with explicit consent/source acknowledgement and draft recovery.
2. **Secure intake link/API:** retain hashed owner-revocable keys; add scoped capabilities, rotation, shared rate quotas, idempotency and operational health.
3. **Selected email:** delegated mailbox permission or a verified inbound forwarding route; preserve sender, thread/event IDs and original authorised text. Avoid full-inbox access by default.
4. **WhatsApp Business:** official webhook and media retrieval with business authorisation; do not claim access to personal WhatsApp history or unrelated device conversations.
5. **Voice/upload:** private upload, scan/quarantine, supported MIME/size/duration limits, asynchronous transcription and citations into immutable transcript offsets.

Proposed initial upload envelope for engineering sizing is 25 MB per item and ten minutes per audio clip; product/security must confirm or replace these before implementation. Record actual supported formats and device limits. Never advertise those numbers until enforced and tested.

Store raw evidence before extraction. Preserve transcript revisions, language, uncertain terms and timestamped audio citations. Test Nigerian English, code-switching, names, dates and amounts; do not invent missing words. Unsupported or unsafe media must fail without creating trusted facts.

Evidence-to-deal matching must be authorised and explainable. Ambiguous matches remain unresolved; a similar company name/phone is not enough to auto-attach sensitive evidence. Quarantined or withdrawn evidence cannot feed downstream agents.

**Autonomous ingestion change:** current external intake becomes proposals only through a member's Capture action. A production auto-prepare path is an explicit new backend capability: enabled by an owner under consent policy, operates only on authorised/unambiguous evidence, creates cited proposals, never approves facts, and respects pauses/withdrawals server-side. Update the shared workflow and its tests rather than bypassing Capture semantics.

**Acceptance evidence:** duplicate/revoked-key tests, malformed/oversized media, scanner failure, transcription timeout, unsupported language, ambiguous matching, withdrawn consent, cross-tenant objects, expired signed URLs and replay after acknowledgement loss.

## 10. Autonomous agents and durable orchestration

### Agent responsibilities

| Agent | Autonomous internal work | Human/permission gate |
| --- | --- | --- |
| Intake | Fetch authorised source events, deduplicate, classify and suggest deal matches | Source connection/consent; ambiguous match needs a person |
| Extraction | Produce schema-valid cited candidate fields, conflicts and uncertainty | Facts still require eligible review |
| Follow-up | Derive due work and prepare internal reminders/task suggestions | Any customer contact requires exact approval |
| Outreach | Prepare sales copy from approved facts and current quote references | Exact recipients, content and attachments approved before dispatch |
| CRM sync | Prepare mapped patches and differences from approved facts | Exact external record write approved, then execution with valid credentials |

Agents are bounded workers, not an unrestricted chat interface. Support AI is a separate account-private service with no automatic deal-data access.

### Run state machine

```text
queued -> running -> succeeded
                 -> waiting_for_review -> queued (approved/revalidated execution)
                 -> retry_scheduled -> queued
                 -> failed / blocked / cancelled
```

Use separate preparation and external-execution jobs. Persist attempts and outputs. A UI state must read durable run data, not infer that an animation is execution evidence.

**Required worker guarantees:** transactionally created intent; short bounded execution; lease/heartbeat and recovery after crash; atomic claim; exponential backoff with jitter; maximum attempts; provider Retry-After handling; dead-letter/manual recovery; per-workspace fairness; concurrency caps; cancellation; owner pauses; membership/connection recheck before each sensitive action; trace correlation.

Use event-triggered wake-on-enqueue processing. Do not implement an always-on polling loop in the browser or assume a request continues after termination. Use documented delayed-job capability for known future actions when available; otherwise a supported time-based fallback with explicit delivery window. Retry wakeups should exist only while pending/retry work remains. Derive overdue display state from timestamps instead of cron-writing it.

Exactly-once execution across an external provider is not a general guarantee. Aim for durable at-least-once processing with intent deduplication, provider idempotency and reconciliation. A timeout after possible acceptance is `unknown`, not a reason to blindly send again.

**Acceptance evidence:** stop the worker after claim and after provider acceptance; restart and prove recovery without duplicate action. Remove member/disconnect provider/pause agent between preparation and execution; prove dispatch is denied. Overlap workers and prove one intent wins the claim. No Guided demo event can enqueue a production job.

## 11. Exact approval and external execution contract

Approval must bind to a canonical payload hash covering workspace, deal, provider/account, recipient/target, subject/body, attachment hashes, approved facts, quote revision, requested CRM patch, policy version and expiry. The authenticated approver and their authority are server-recorded.

**Never treat a general “agent enabled” toggle as approval to send future messages or mutate external records.** Preparing a draft is different from approving it; approving facts is different from approving the outbound action.

Before dispatch, atomically revalidate:

1. Approval exists, is unexpired and matches the exact payload.
2. Approver/initiator still has the required membership and authority.
3. Source/fact/quote versions remain eligible; disputes or material changes invalidate dependent approval.
4. Connection credentials/scopes remain valid and the destination is still correct.
5. Agent/workspace pause and consent policies allow execution.
6. Intent is not already dispatched or awaiting unknown-outcome reconciliation.

Customer-facing states must distinguish `draft`, `awaiting approval`, `approved`, `queued`, `provider accepted`, `delivered` where proven, `bounced`, `failed`, `unknown`, `cancelled` and `invalidated`. Do not claim read status without an appropriate provider signal, lawful basis and clear caveats. Existing `Copied · not confirmed sent` remains accurate for manual copying.

Record the exact approved payload and every execution attempt; redact secrets. Provider callbacks update delivery evidence monotonically under a tested precedence model. Retry only when safe, or after reconciled non-delivery and fresh review if content changed.

**Acceptance evidence:** edited recipient, modified attachment, replaced quote, disputed fact, concurrent approvers, expired approval, removed approver, duplicated click, webhook reordering, provider timeout and failed token refresh all produce safe, explainable states.

## 12. Integration implementation playbook

### Shared connection contract

- Gmail, Outlook, HubSpot and Salesforce connections are per-member. WhatsApp Business and Zoho are shared workspace connections under current product rules.
- Use provider OAuth when supported; authorisation-code flow with PKCE where supported, unpredictable single-use state bound to session/tenant, exact redirect allowlist and safe callback error handling.
- Request the smallest scopes for enabled tasks. Credential storage must be server-only, encrypted using a supported managed secret-storage approach, versioned and auditable; public metadata must not contain refresh/access tokens.
- Serialize refresh or use compare-and-swap so concurrent workers do not corrupt rotating tokens.
- Connection states: unconfigured, authorising, verified/connected, limited, expired, revoked, error and disconnected. Show Connected only after actual credentials and a successful scope/account verification.
- Disconnect revokes credentials where supported, cancels/blocks queued work and stops subscriptions. Do not erase audit evidence; handle retained source copies under consent/retention policy.
- Provide provider-specific rate limiting, circuit breaking, bounded retries, sandbox/live separation, sync cursors and callback subscription renewal.

### Provider delivery sequence

**Email first:** implement one of Gmail or Outlook for the pilot, with selected-message ingestion and approved sends. Transactional email for platform notices is separate from a user's delegated mailbox. Verify send-as identity, thread handling, attachment references, spam/bounce/suppression rules and unknown-send reconciliation.

**WhatsApp next:** official business setup, inbound verification, media downloads, opt-in, applicable messaging windows and approved templates. Treat voice transcripts as proposals. Outbound WhatsApp also uses exact-action approval; no personal-account scraping or implicit bulk marketing.

**Pilot CRM next:** pick the buyer's actual provider; implement authorised field mapping, external ID/link confirmation, previewed patch and conflict/ETag handling where supported. Do not overwrite more recent external edits or trigger outbound automations without understanding their effects. Creating/updating a CRM record is an external action and requires approval.

**Other CRMs:** repeat certification independently for HubSpot, Salesforce and Zoho. A common adapter interface does not make provider semantics interchangeable. Document shared-account versus member-account permissions and vendor plan prerequisites.

Each provider needs a certification sheet: registration owner, scopes, sandbox tests, renewal/revocation, callback verification, limits, mapping, idempotency/reconciliation capability, retention, known limitations, support runbook and a real account end-to-end pass. Production launch may enable only certified providers.

## 13. Billing, NGN subscriptions and entitlements

Keep live and illustrative billing separate. Current illustrative catalog: Free; Starter NGN 45,000/month or 450,000/year; Growth NGN 120,000/month or 1,200,000/year. These are current demonstration values, **not approval of final commercial pricing or enforceable entitlements**. Product must approve plan inclusions, seat model, AI/storage limits, taxes, trial/grace/refund/cancellation rules and final NGN amounts before paid launch.

### Paid release requirements

- Choose a provider after verifying Nigerian business eligibility, NGN settlement, supported recurring billing, refunds, dispute tooling and webhook semantics. Do not assume any advertised provider supports this exact arrangement.
- Use hosted checkout/tokenisation; never store raw card details. Maintain sandbox/live separation and owner-only checkout authority with step-up for sensitive changes.
- Trusted server catalog determines price, currency and plan; never accept client-supplied charge amount or simulated invoice as proof of payment.
- Verify signed callbacks, deduplicate provider events and verify event/resource details server-side. A successful redirect does not grant paid access.
- Persist billing ledger and subscription state, including activation, renewal, cancellation-effective date, payment failure, grace, suspension, refund and chargeback handling.
- Enforce approved entitlements on the server for seats, AI, storage and enabled services. Define fair overage handling and prevent upgrades from racing with resource creation.
- Reconcile subscriptions and payments with provider records; alert on orphan payments, duplicated events or inconsistent entitlements.
- Issue accurate NGN invoices/receipts under finance-approved tax treatment. Keep real records immutable and separate from sample invoice downloads.
- Instrument actual usage events with unique IDs and billing periods; existing record counts are not monthly AI-call billing meters.

**Acceptance evidence:** sandbox checkout, signed/forged/replayed callback, abandoned redirect, price tampering, duplicate charge intent, failed renewal, cancellation timing, refund/chargeback, expired subscription and concurrent seat/usage requests. Paid commercial launch requires a finance-reviewed live low-value transaction/refund test with authorised credentials.

A free commercial pilot can keep payments unavailable; it still needs clear terms and honest plan/status wording, not a simulated paid entitlement.

## 14. Notifications and human-integrated support

Build a durable notification record separate from the action it describes. Deduplicate by action/version/recipient; honour personal preferences and workspace permissions. In-app alerts can reflect true pending decisions before external notification delivery is configured.

Transactional email requires a verified sender domain, SPF/DKIM and appropriate DMARC policy, signed delivery events, bounce/complaint suppression, retry classification and visible failure state. Distinguish platform email from customer mailbox sends. Never announce “member invited by email” or “support alerted” merely because a draft was prepared.

Support conversations remain account-private. AI receives only the issue transcript and approved product help; no automatic workspace records, provider credentials or general CRM context. If future diagnostics include customer data, require explicit bounded permission and redaction.

Human handoff needs: issue/thread ID, user-approved transcript/summary, dispatch record to `support@klozdesk.com`, actual acknowledgement, assigned human, status, timestamps and user-visible follow-up. Domain setup alone is insufficient: someone must own the inbox or ticket queue. Prevent duplicate handoffs and avoid AI claiming that a person responded.

Support lead must publish real operating hours, response targets and escalation procedure before selling prompt human support. Targets require staffing and tooling; do not invent a 24/7 promise. Stop/retry/failure behaviour must preserve issue history without leaking it to other accounts.

## 15. Privacy, consent and lifecycle operations

Prepare a data inventory covering accounts, workspace records, raw evidence, attachments/transcripts, approved history, provider tokens, support, AI inputs/outputs, logs, billing, local drafts and backups. For each: owner/controller/processor, purpose/legal basis, access scope, storage location, retention, export and deletion method.

For Nigerian customers, obtain qualified review of applicable Nigeria Data Protection Act/NDPC obligations, processor agreements, cross-border transfers and any registration/audit obligations. Do not claim compliance merely because RLS or encryption exists. Record AI/transcription/provider processing terms, region and retention; do not promise zero retention or no training without verified contractual support.

### Required controls

- Granular source permission/consent provenance and revocation; dependent proposals/actions become blocked or stale when their sources are withdrawn.
- Private evidence objects, bounded signed URLs and permission recheck; malware scanning and authorised redaction.
- Retention by data class, not one deletion timer. Current handled-intake cleanup is explicit and preserves approved source/history until authorised deletion; any automatic retention feature is a separately approved change.
- Account/workspace export with clear scope and server-attributed identities only. Large exports become expiring, authorised background tasks, with audit and download controls.
- Deletion workflow across live records, objects, credentials, queued jobs, notifications, support, vendors and backups according to lawful retention/restore rules. Acknowledge completion only for components actually completed.
- Account closure immediately blocks access, then retries remaining identity/vendor cleanup safely. Reconcile failures without reopening the account.
- Define workspace ownership transfer or documented controlled offboarding before losing an owner leaves a team stranded. No unrestricted multi-workspace creation is implied by the current owner-UUID model.
- Clear or isolate sensitive local drafts when signing out/switching accounts on shared devices; retain truthful device-only preference behaviour.
- Document retained audit/billing evidence, access restrictions and lawful deletion exceptions. Backups must age out under policy; restoration must reapply deletion/closure tombstones.

**Acceptance evidence:** cross-account export denial, revoked signed URL, source withdrawal, account closure with stale jobs, object/vendor deletion retry, owner offboarding, shared-device account switch and restore after deletion.

## 16. AI safety, quality and cost controls

Keep extraction grounded in authorised evidence. `src/routes/api/suggest.ts` and `src/lib/klozdesk-suggest-data.ts` provide existing validation/citation foundations; extend them rather than accepting unstructured model output directly.

Requirements: bounded inputs; schema-valid output; verbatim or timestamped citations verified against immutable source; missing/uncertain fields left unresolved; configurable-field support; explicit conflict generation; no financial/stage approval by the model; redacted errors; model/prompt/schema version; latency, tokens and cost metering; timeout/cancellation; deterministic fallback.

Existing AI paths select a specific gateway model in code; verify its deployment availability and define a controlled, evaluated fallback rather than assuming an identifier guarantees service. An excerpt occurring in the source proves citation presence, not that the proposed value is supported by that excerpt. Evaluate semantic support and high-risk field correctness independently.

Treat transcripts, email, attachments, CRM notes and support messages as untrusted content. Prompt injection cannot change tenant scope, read tokens, override policy or invoke a tool outside a pre-authorised capability. Tool arguments and outputs require independent server validation. Keep action approval enforcement outside prompts.

Build a versioned evaluation set using synthetic or consented/redacted examples: multiple industries, Nigerian currency/dates, code-switching, names, weak audio, contradictions, omitted facts, malicious instructions, wrong-deal matches and revoked evidence. Record citation precision, unsupported-claim rate, field accuracy, abstention, correction/acceptance rates and performance by case type.

Proposed initial release gate: zero uncited approved changes or unauthorised external actions in the test suite; at least 98% exact citation validity on the curated extraction set, with every failed case reviewed. Product/AI lead must approve field-quality thresholds by risk before launch; aggregate accuracy must not hide amount/date/recipient failures. These are targets to verify, not measured results.

Set per-workspace budgets, max attempts/input/tokens and kill switches. AI failure leaves manual Capture/Review usable. Do not label derived confidence scores as calibrated probability without evaluation. Never report “time saved” without a measured baseline and denominator.

## 17. Observability, service objectives and recovery

### Instrumentation

Structured, redacted events need correlation ID, tenant-safe identifier, job/action ID, operation, result code, latency, attempt and provider/model version where relevant. Never log session cookies, tokens, passwords, full customer evidence or unredacted support text by default. Restrict operator access and audit sensitive diagnostic reads.

Track API errors/latency, auth abuse, job queue age, dead letters, stale leases, approval wait time, provider errors/rate limits, unknown sends, webhook lag, connection expiry, AI cost/quality, notification delivery, realtime fallback, revision conflicts, storage usage and billing reconciliation. Alerting must have a staffed owner and a tested destination.

### Proposed initial SLOs — require load and recovery evidence

| Objective | Initial target | Measurement boundary |
| --- | --- | --- |
| Core availability | 99.5% monthly | Customer-authenticated reads/writes, scheduled maintenance disclosed |
| Ordinary API latency | p95 under 1 second | Bounded reads/writes at declared pilot load; excludes media/AI/provider completion |
| Typed evidence to proposals | p95 under 30 seconds | Durable receipt to reviewable proposals, for supported inputs/provider available |
| Approved action pickup | p95 under 60 seconds | Valid approval to executor claim; delivery depends on provider |
| Backup recovery | RPO at most 24 hours; RTO at most 4 hours | Only after supported backup capability and restoration drill prove these targets |

If the selected service plan cannot meet recovery targets, change the plan/process or disclose revised targets before release. Never present an untested backup policy as a guarantee.

### Required runbooks

Authentication outage; database outage; stale/corrupt workspace; queue backlog; duplicate/unknown send; compromised/revoked connection; webhook outage; AI failure/budget overrun; abuse spike; support delivery failure; payment mismatch; accidental deletion; privacy incident; owner offboarding; domain/DNS failure.

Each runbook contains detection signal, affected feature, owner, safe pause, diagnosis, recovery/reconciliation, customer communication and evidence to resume. External actions have per-provider and workspace emergency stop controls. Re-enabling does not silently flush stale approvals.

Backups must cover database plus private objects and enough configuration to recover. Secrets are restored through approved secret management, not copied into backup documentation. Test restoration in isolation, verify row/object counts and audit integrity, reapply closure/deletion markers, and keep email/CRM dispatch disabled during restore.

## 18. Testing and engineering delivery requirements

### CI and reproducible delivery

- Pin compatible dependencies/lockfile; use supported install tooling. Run the CRM generator and fail on stale generated output.
- Run unit/component tests with bounded workers, lint/static checks, schema/contract tests and a deployed-environment smoke test. Use the project's supported automated build/type-check workflow.
- Scan dependencies, secret exposure and application/database policies. Review high-impact changes, migrations, credentials and approval logic with a second engineer.
- Separate unit tests from external integration tests; provider sandboxes and test identities must never use customer credentials.
- Browser scripts currently create disposable accounts and some historical scripts leave them behind or rely on auto-confirm. Rewrite/test the harness for verified staging identity and automatic cleanup; never enable production auto-confirm to satisfy old QA scripts.
- Record commit, environment, migrations, feature flags, provider configuration version, test results and reviewer in the release manifest.

### Minimum release test matrix

| Suite | Concrete proof required |
| --- | --- |
| Identity/tenancy | Correct/wrong credentials, verified identity, reset, revocation, two tenants, invitation replay/expiry, account closure |
| Workflow/rules | Capture consent/citations, conflicts, sign-off amount boundaries, all roles, dispute/rollback, stale revisions |
| Durable agents | Claim overlap, crash recovery, backoff, cancellation, pause/revocation, fair quotas, dead-letter recovery |
| External action | Exact approval, invalidation, duplicate click, timeout ambiguity, provider idempotency, signed/out-of-order callbacks |
| Integrations | Real sandbox connection, scopes, token refresh/revoke, webhook subscription renewal, provider errors and mapping conflicts |
| Privacy | Scoped export, attachment access, consent withdrawal, deletion retries, shared-device local data, restore with tombstones |
| Billing if enabled | Signed callback, NGN amount verification, entitlement races, renewals, cancellation/refund and reconciliation |
| Support | Account isolation, streaming failure/stop, real handoff dispatch, assignment and acknowledgement |
| UI/accessibility | Keyboard/focus, screen-reader labels, status announcements, non-colour cues, reduced motion, 320/390px mobile and desktop |
| Offline/realtime | No false save/send offline; reconnect idempotency/conflict resolution; draft-safe refresh and removed-member denial |
| Load/recovery | Declared pilot volume, large workspaces, burst intake, rate limits, provider degradation, backup restore and rollback drill |
| Demo isolation | Guided demo never saved, enqueued, billed, notified externally or included in live metrics |

Test the central production flow from a real staging session: verified sign-up -> invite -> connect supported source -> receive evidence -> durable proposal -> role-gated review -> exact action approval -> provider execution -> outcome read-back -> second member/reload confirmation. Empty/signed-out/demo-only testing does not certify this flow.

Latest available scan results contained no findings in the returned app-MCP, database and supply-chain categories; database and supply-chain results were marked stale. A full current deep application-security result was not provided. This is not a security clearance. Require a fresh release scan and manual tenant/approval review before launch, and record any disabled checks or accepted risks explicitly.

## 19. Ordered implementation backlog

Complete and test each work package before enabling the dependent feature. Estimates require team sizing; this document does not promise dates.

| ID | Work package | Lead | Dependencies | Acceptance / exit evidence |
| --- | --- | --- | --- | --- |
| MR-01 | Choose pilot/connected/paid boundary, assign owners and define supported load | Product/engineering lead | Business decisions | Signed scope, customer promises, feature matrix and backlog owners |
| MR-02 | Environment separation, domain, Secrets inventory and release pipeline | Platform | Domain, environment access | Test/demo cannot modify customer data; reproducible deployment and smoke pass |
| MR-03 | Strict auth, email verification/reset, session and CSRF/abuse hardening | Backend/security | MR-02, verified sender | Identity/CSRF/recovery tests and no production demo bypass |
| MR-04 | Permission/tenancy certification and owner lifecycle | Backend/security | MR-03 | API/RLS/export/realtime/job denial matrix; owner offboarding process |
| MR-05 | Data/retention inventory, backups and deletion recovery | Backend/privacy | MR-02/04, legal review | Restore drill; scoped export/deletion and retention documentation |
| MR-06 | Private evidence/media pipeline and durable intake contracts | Backend | MR-04/05, storage/scanner/transcription | Replay, quarantine, citation and consent failure tests |
| MR-07 | Job/outbox model, dispatcher, leases, retries and action state machine | Backend/platform | MR-04/06 | Crash/overlap/retry/pause tests; truthful persisted run UI |
| MR-08 | AI evaluations, prompt-injection controls and cost budgets | AI/backend | MR-06/07 | Versioned evaluation report and bounded failures/costs |
| MR-09 | Exact-action approval, invalidation and delivery reconciliation | Backend/security | MR-07/08 | Changed payload/version/revocation denied; duplicate/unknown handling proven |
| MR-10 | First email provider plus transactional notifications and human support | Integrations/support | MR-03/09, registrations/DNS/staffing | Real approved sandbox send, delivery event, support dispatch and acknowledgement |
| MR-11 | WhatsApp Business ingestion/execution | Integrations | MR-06/09, business onboarding | Consent/media/template/window and callback certification |
| MR-12 | Pilot CRM adapter, then remaining providers separately | Integrations | MR-09, buyer/provider selection | Mapped exact approved patch, conflict and revocation certification |
| MR-13 | Real NGN billing/usage/entitlements, only if paid scope selected | Billing/backend | MR-03/04, provider/pricing/legal | Payment and reconciliation tests plus approved live transaction/refund |
| MR-14 | Telemetry, SLOs, alerts, incident/support runbooks | Platform/support | Instrumentation from MR-02 onward | Alert exercise, latency/load evidence, recovery/unknown-send drills |
| MR-15 | Release QA, security review, accessibility and production smoke | QA/security | All enabled feature packages | Complete release evidence matrix; no unresolved release-blocking risk |
| MR-16 | Controlled onboarding and outcome measurement | Product/pilot lead | MR-15 | Consented cohort, baseline, support coverage, adoption/quality review and rollback authority |

MR-14 instrumentation begins early, not after providers are live. MR-11/12/13 are conditional on the published scope; disabled work must remain visibly unavailable. No package is marked complete merely because this playbook exists.

### External decisions/credentials the team must supply

- Owned production/sender domain and authorised DNS access.
- Provider app registrations, business approvals, sandbox accounts and permitted scopes.
- Real pilot channel/CRM priority and expected users/deals/evidence volume.
- Final pricing/plan inclusions and payment-provider commercial approval, if charging.
- Supported storage/backup plan, data locations and processor/legal review.
- Named support staff, operating hours, response commitments and incident contacts.

These are dependencies, not reasons to bypass security or simulate Connected/Delivered/Paid states.

## 20. Release gates and sign-off

### Gate A — safe controlled pilot

- [ ] Strict verified identity; no permissive demo login on the customer path.
- [ ] Environment separation and two-tenant permission tests passed.
- [ ] Capture -> review -> approved facts -> draft works after reload with real staging accounts.
- [ ] Account/team changes, revocation, exports and deletion are verified.
- [ ] Backup restoration, privacy disclosures, support ownership and incident response are documented and exercised.
- [ ] Fresh security review, accessible mobile/desktop QA and declared-load tests passed.
- [ ] Unsupported integrations, autonomous execution and payments remain clearly unavailable.

### Gate B — connected commercial release

- [ ] Gate A passed.
- [ ] Durable agent jobs survive retries/restarts and read real state in the UI.
- [ ] At least one authorised inbound integration and one exact-approved external action are certified end-to-end.
- [ ] Approval invalidation and provider unknown-outcome reconciliation proven.
- [ ] Real notification/support dispatch has delivery evidence and a staffed recipient workflow.
- [ ] All marketed providers are separately certified; unready providers remain disabled.
- [ ] AI quality/cost, SLOs, operational alerts and provider runbooks meet approved targets.

### Gate C — paid commercial release

- [ ] Gate A and every marketed Gate B capability passed.
- [ ] Final NGN catalog, terms, taxes and refund/cancellation policy approved.
- [ ] Real verified payments drive server-side entitlements; demo state never does.
- [ ] Renewal, failure, reconciliation and refund tests passed; finance signs off.

### Sign-off record

Record release commit, environment/domain, enabled provider list, migration set, tests/scan dates, remaining limitations and rollback plan. Required signatories: engineering lead, security/privacy owner, product lead, operations/support owner, and finance owner if payments are enabled. Unmet gates require explicit scope reduction or delayed launch, not a success label.

## 21. Measuring whether the product is market-ready in practice

Engineering reliability is necessary, but it is not proof of demand or guaranteed investment. Run a consented pilot and measure:

- Time from debrief to reviewable work and from approval to safe follow-through.
- Weekly active workspaces/members and repeated use without founder intervention.
- Proposal acceptance/correction/rejection with denominators and risk/field breakdown.
- Missed/overdue follow-ups and approval bottlenecks, compared with a documented baseline.
- Provider/job failure and unknown-outcome resolution times.
- Support response/resolution and customer-reported trust problems.
- Willingness to pay, paid conversion when enabled, churn reasons and gross cost per active workspace.

Pipeline “value at risk” remains approved amount exposure on real active deals, deduplicated across risk reasons. It is not forecast loss, collected revenue or money saved. Samples and Guided demo activity must be excluded from all real adoption, revenue and ROI claims.

**Definition of done:** the selected release scope is supported by verified identity and permissions, durable and accountable processing, accurate external outcome states, operational recovery, clear customer terms and measurable repeated customer use—not merely a polished interface.

## 22. Engineering source map and handoff evidence

Use these entry points to create implementation issues; do not edit generated or managed files independently.

| Area | Repository entry points |
| --- | --- |
| Build and routing | `klozdesk/build.mjs`, `klozdesk/template.html`, `klozdesk/modules/order.json`, `src/routes/index.tsx`, `vite.config.ts`, `package.json` |
| Auth, cookie and password re-verification | `src/lib/klozdesk-session.server.ts`, `src/routes/api/login.ts`, `src/routes/api/signup.ts`, `src/routes/api/account.ts`, password routes |
| Shared save, validation and approvals | `src/routes/api/workspace.ts`, `src/lib/klozdesk-workspace-data.ts`, `src/lib/klozdesk-rules.ts`, `klozdesk/modules/core/workflow.js` |
| Collaboration and invitation identity | `src/routes/api/team.ts`, `src/lib/klozdesk-team-data.ts`, `drizzle/migrations/0001_secure_workspace_membership.sql`, `drizzle/migrations/0014_account_bound_invitation_inbox.sql` |
| Intake, limits and deduplication | `src/routes/api/ingest.ts`, `src/routes/api/public/ingest.ts`, `src/lib/klozdesk-ingest-data.ts`, `drizzle/migrations/0005_inbound_evidence_intake.sql` |
| Realtime and offline | `src/routes/api/realtime-token.ts`, `klozdesk/modules/core/live.js`, `klozdesk/modules/core/offline.js`, `drizzle/migrations/0006_deal_records_and_live_updates.sql` |
| Suggestions | `src/routes/api/suggest.ts`, `src/lib/klozdesk-suggest-data.ts`, `src/test/klozdesk-suggest-data.test.ts` |
| Agents and provider directory | `klozdesk/modules/agents/engine.js`, `klozdesk/modules/agents/actions.js`, `klozdesk/modules/integrations/view.js` |
| Billing and account export | `src/lib/klozdesk-billing.ts`, `src/routes/api/billing.ts`, `src/routes/api/personal-export.ts`, `src/lib/klozdesk-account-data.ts` |
| Settings/retention | `src/lib/klozdesk-settings.ts`, `src/routes/api/settings.ts`, `drizzle/migrations/0007_workspace_settings_controls.sql` |
| Support and human handoff | `src/lib/klozdesk-support.functions.ts`, `src/routes/api/support.chat.ts`, `src/lib/klozdesk-support-guide.ts`, `drizzle/migrations/0012_support_conversations.sql` |
| Health and Guided demo | `klozdesk/modules/today/health.js`, `klozdesk/modules/today/demo.js`, `src/test/klozdesk-today.test.ts` |
| Regression and browser QA | `src/test/`, `vitest.config.ts`, `klozdesk/tests/README.md`, `klozdesk/tests/*.e2e.py` |

For every delivery issue, attach: requirement ID, affected source/API/schema, threat/failure cases, migration/compatibility plan, test evidence, operational dashboard/runbook, product wording and release flag. A reviewed issue is complete only when its customer-visible outcome reads back correctly in the target environment.

This playbook was prepared from repository review and the available scan metadata. It does not verify current provider accounts, DNS, live payment availability, deployed migration completeness, backup capability or measured production SLOs. The release team must supply that evidence before signing off.