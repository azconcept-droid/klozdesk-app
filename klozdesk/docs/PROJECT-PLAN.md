# Klozdesk — product baseline, modules and sprint plan

Planning baseline: 30 November 2026. Repository inspected at `6350054`. Status: proposed delivery plan, not a claim that features are implemented or dates committed.

Confirmed direction from the founder: use this repository's code interface as the template for building Klozdesk. Adapt its layouts, visual hierarchy, components and interaction patterns into the product. The repository is the implementation starting point for the interface; Klozdesk's requirements determine what those interfaces do.

## 1. What we are building

Klozdesk, “The Deal Brain”, turns authorised sales conversations into evidence-backed deal updates and reviewable next actions. The first market is Nigerian high-ticket sales teams: solar/energy, property and industrial distribution are candidate verticals. Select one initial workflow through discovery. The promise is “Less paperwork. More selling.”

The critical loop is capture → preserve original → transcribe → extract source-linked claims → review changes → draft from approved facts → approve the exact action → record the provider outcome.

Five working areas: Today, Deals, Capture, Review, Money & Team. Primary roles: rep, manager, finance and workspace owner. SDR/AE/RevOps dashboard personas in the prototype are design examples, not the production permission model.

Money has a separate truth: a buyer saying “I paid” and an uploaded receipt are evidence awaiting verification, never payment settlement. AI must not settle payments, close deals, change prices/discounts, export workspaces or merge identities.

## 2. Evidence and limits of this review

Sources inspected:

- Repository README, deployment configuration, bundled HTML application logic, runtime support and tracked file inventory.
- Root and `HTML/` bundles: matching hashes for both HTML and support files; duplicate packaging, not separate applications.
- Figma archive inventory: design file exists; editable canvas has not been visually audited.
- `/Users/quadri/Downloads/Klozdesk_Brand_Direction.md`.
- Adjacent handbook source: `content/b-product-1.typ`, `b-product-2.typ`, `d-plan.typ`, and selected strategy sections in `c-strategy.typ`.
- Supplied logo paths exist. Final rendering, clear space and contrast still require design validation.

This is a source-based planning audit, not a completed browser interaction, security, provider or customer validation audit. No claim of literal 100% understanding is defensible until the open decisions and validation tasks below are closed. Handbook provider/legal statements are planning inputs, not independently verified current guidance; revalidate official documentation and obtain the specified counsel review before implementation or launch.

The founder clarified that the repository supplies the interface template. The handbook and brand direction supply the proposed Klozdesk requirements and identity; prototype features do not automatically become product commitments. The handbook's reference to a marketing archive does not describe the interface-template role confirmed for this repository. Detailed handbook scope remains subject to normal product refinement.

## 3. Current implementation and gap map

| Area | Observed repository evidence | Disposition |
|---|---|---|
| Application | Standalone packed HTML, bundled assets, custom React-based runtime | Extract/adapt existing interface code into maintained source and build pipeline, preserving the template's visual structure |
| Dashboard/personas | Local screen/persona switching, sample metrics | Adapt dashboard layout and interactions into Today; replace fictional metrics |
| Deals/pipeline | Hard-coded deals and stages, multiple views | Build persisted tenant-scoped records and history |
| Contacts/companies | Fixture arrays and enrichment actions | Build minimal people/accounts; defer enrichment waterfall |
| Authentication | Sign-in changes local `signedIn` state | Implement actual identity, sessions and server permissions |
| Creation/import | Forms and notifications; sample import success messages | Implement validated CRUD and a previewed import if needed |
| Agents/sequences | Named agents, policy switches, outreach sequence samples | Exclude autonomous sequences and AI personalities from pilot |
| Review/approval | Local decision state, confidence-based batch approval, timeout policy examples | Rebuild evidence review and exact approval; no timeout approval for high-impact work |
| Reports | Fixture KPIs and toast-based exports/report creation | Build operational measures; defer general report builder |
| Settings/integrations | Sample connection states and role matrix | Build real permission checks, connection health and coverage |
| Production services | No product API, schema, migrations, worker or automated test suite found in tracked inventory | New implementation |
| Branding | Prototype assets include Recorm naming; supplied Klozdesk brand is separate | Apply Klozdesk name, assets, tokens and language |

`support.js` is rendering infrastructure, not a CRM backend. Its fetch calls do not establish production business integrations. “Connected”, “imported”, “approved” and “exported” prototype text is not evidence of those operations succeeding.

### Interface adaptation map

| Existing template | Klozdesk destination | Adaptation |
|---|---|---|
| Navigation shell, header, search and profile | Shared application shell | Retain layout language; apply Klozdesk branding and navigation |
| Dashboard cards and activity views | Today | Populate with approvals, changes, stale quotes and due actions |
| Pipeline, tables and deal detail patterns | Deals | Preserve useful layouts; add evidence, quote versions and next actions |
| Contacts/company views and forms | Deal people and accounts | Adapt existing components to persisted Klozdesk records |
| Approval queue and detail panel | Review | Retain queue/detail interaction; add source spans, conflict states and exact approval |
| Settings, role tables and connection cards | Money & Team settings | Adapt presentation; implement real roles, consent and connection coverage |
| Report cards/charts | Pilot operational metrics | Reuse visual components for measured results |
| No verified equivalent for capture/evidence playback | Capture | Build missing screens using the template's component language |
| No verified equivalent for quote/payment evidence management | Money & Team workflows | Extend the template with versioned quote and finance views |

First inventory the rendered screens and their code, then extract reusable components and tokens. Establish desktop/mobile screenshot baselines before refactoring, and compare adapted screens against them with intentional Klozdesk changes recorded. Preserve useful interaction code where practical; replace fixture/stub behavior with tested application services. The packed export format may require refactoring, but does not justify an unrelated visual redesign. Interface reuse reduces design work; backend, permissions and workflow correctness still require implementation.

## 4. Architecture and data ownership

Proposed architecture follows the handbook: modular monolith, PostgreSQL, private object storage, transactional outbox, one background worker, provider adapters. Choose concrete hosting/framework/auth providers in Sprint 1 after constraints and costs are known. Start with PostgreSQL search and polling/SSE; no separate vector database or microservices requirement.

Core records: Workspace, User, Membership, Consent, Source, TranscriptVersion, Claim, ClaimEvidenceSpan, Deal, Contact, Company, DealRevision, ReviewDecision, CatalogVersion, QuoteVersion, DraftVersion, Approval, OutboxJob, ProviderAttempt, ProviderEvent, PaymentEvidence, PaymentAllocation, AuditEvent, UsageMeter and Connection.

Every business record is tenant-scoped. Sources preserve original bytes/hash, author, timestamp and consent reference. Claims preserve raw and normalised values, units/currency, speaker hypothesis, modality, polarity, evidence span and status. Review decisions and revisions are append-only history. Define retention and deletion treatment explicitly rather than promising permanent immutability for personal data.

Claim states: confirmed, reported, inferred, conflicting, unknown. Human confirmation of a conversation claim must never promote payment truth. Quote versions and payment events are independent records.

Approval binds recipient, body, attachments, amounts, quote/catalog/source versions, actor and expiry. Re-check permissions, consent and versions at execution. Any material edit invalidates approval. Commit the authorised operation and outbox event together; use idempotency and reconciliation, not an assumption of exactly-once delivery.

## 5. Module coverage register

All modules below are planned production work. FE = full-stack/product engineer; BE = lead/backend engineer; PO = founder/product; UX = design/accessibility; QA = test/evaluation owner.

| ID | Module and required capabilities | Dependencies | Owner | Sprints |
|---|---|---|---|---|
| M01 | Product discovery: vertical, jobs, baseline time, pilot terms, success criteria | None | PO | 1–2, 7–12 |
| M02 | Interface adaptation: template screen/code inventory, component extraction, Klozdesk logos/tokens, responsive navigation, states, accessibility and visual comparison | M01 | UX/FE | 1–2, ongoing |
| M03 | Engineering foundation: maintained source, CI, environments, migrations, secrets, rollback | None | BE | 1–2 |
| M04 | Identity/tenancy: invitations, sessions, recovery, revocation, roles, field/action permissions, step-up | M03 | BE | 2, 6 |
| M05 | Consent/source governance: purpose, provenance, withdrawal, retention, processing eligibility | M04 | BE | 2–3, 6 |
| M06 | Capture: voice record/upload, text debrief, selected email, document upload, status/retry, local queue | M02–05 | FE | 3 |
| M07 | Evidence archive: private originals, checksums, signed access, quarantine/scanning, transcript versions | M03–06 | BE | 3 |
| M08 | Speech/extraction: provider adapters, spans, alternatives, claims, deterministic checks, abstention | M07 | BE/QA | 3–4 |
| M09 | Deals/people: owner, stage, contact/company, timeline, next action, search, handoff | M04 | FE | 2–4 |
| M10 | Review: old/new diff, evidence playback, accept/edit/reject/unknown, conflicts, concurrent edit guard | M08–09 | FE | 4 |
| M11 | Catalog/quotes: controlled rows, currency, validity, revisions, attachments, stale detection | M09 | BE/FE | 4–5 |
| M12 | Drafts/approvals: approved facts only, missing facts, exact approval, policy and invalidation | M05,10–11 | BE/FE | 5 |
| M13 | Jobs/email outcomes: leased jobs, retries, idempotency, send receipt, unknown reconciliation | M03,12 | BE | 3,5–6 |
| M14 | Money: unverified receipts, finance access, one sandbox provider, event verification/re-query/allocation | M04,07,11,13 | BE | 5–6 |
| M15 | Today/tasks: due follow-ups, waiting reviews, stale quotes, assignment, notification preferences | M09–13 | FE | 4–6 |
| M16 | Team/connections: real connection state, scopes, revocation, coverage, import/export mapping | M04–05,09 | BE/FE | 2,6–8 |
| M17 | Audit/operations: durable audit, redacted logs, metrics, quotas, alerts, support tooling | M03–04 | BE | 2–12 |
| M18 | Privacy/lifecycle: export, deletion, opt-out, backup/restore, offboarding, incident response | M04–07,17 | BE/PO | 2,6–8 |
| M19 | Evaluation/quality: labelled corpus, held-out sets, negative tests, accessibility/performance | All relevant modules | QA/UX | 1–12 |
| M20 | Pilot/commercial: onboarding, support, adoption, review burden, unit costs, paid continuation | Release gates | PO/Support | 7–12 |

## 6. Sprint sequence

**Interface inventory delivered (M02, UX/FE).** See [INTERFACE-INVENTORY.md](INTERFACE-INVENTORY.md) for screen dispositions, component mapping, missing states and 66 desktop/mobile baseline captures. Browser render coverage includes 33 configurations, with representative visual inspection and source review. Full usability and accessibility validation remain implementation work.

**Next in Sprint 1 — adapt the navigation and shared shell.** Map Today, Deals, Capture, Review and Money & Team to routes, align breadcrumbs and extract reusable controls. Follow with the Capture → Review → Deal interface defined in the inventory's ordered actions.

Planning assumption: twelve two-week sprints (~24 working weeks), aligned approximately to the handbook’s six-month programme. Two engineers, founder/PO, UX in months 1–3, QA/evaluation in months 3–6, support in months 4–6; appointments are unconfirmed. These are sequencing envelopes, not capacity-backed commitments. Calendar dates start only once staffing and scope are agreed.

| Sprint | Goal and deliverables | Exit evidence |
|---|---|---|
| 1 | Inventory template screens/code and capture visual baselines; extract shared shell/components and apply Klozdesk branding; inspect sample deals and map workflows; architecture/threat model, source/CI/staging and evaluation corpus | Branded template shell in staging, screen-to-module map, visual comparison, scope/decision log and baseline measurement plan |
| 2 | Adapt template deal/contact views and review shell; identity, invitations, roles, tenant isolation, consent/source schema and persisted CRUD; instrument audit/costs; synthetic capture/review walkthrough | Template-derived views backed by persisted records; cross-tenant tests pass; Gate 0 evidence |
| 3 | Capture-to-transcript: voice/text/selected email and bounded document intake, local queued status, originals, scanning, leased jobs, transcription adapter and alternatives | Interrupted upload resumes safely; withdrawn consent blocks processing; worker crash/replay demo |
| 4 | Transcript-to-reviewed deal: claim schema/validation, source spans, conflict/unknown states, four review actions, versioned deal writes, tasks/Today; minimum catalog/quote model | Corrected amount and ambiguous-number scenarios pass; evidence linked to every accepted high-impact field |
| 5 | Approved follow-up: quote validity/revisions, draft from approved facts, exact approval and role gates, one email adapter, outcome tracking; unverified payment evidence | Changed payload/quote cannot send under old approval; ambiguous send becomes unknown; receipt cannot mark paid |
| 6 | Controlled-alpha gate: harden retries/reconciliation; one payment sandbox adapter; export/delete/restore; security review/remediation; held-out AI evaluation; accessibility/mobile performance | Gate 1 passes, or live pilot remains blocked and scope/timing is revised |
| 7 | Onboard 1–2 consenting companies: coverage setup, sample import where needed, first-value flow, onboarding/support runbooks, observable failures | Real agreed workflow completed; support minutes, review time and corrections captured |
| 8 | Reliable pilot operations: improve observed friction; rehearse withdrawal, deletion, offboarding, restore and incident response; evaluate eligible official WhatsApp sandbox separately | Gate 2 evidence; live-provider expansion only if separately ready |
| 9 | Reduce review burden: prioritise observed errors, improve extraction/UX using training partition, regression-check held-out set; actionable manager views | Improvement without loss of evidence coverage or increase in material errors |
| 10 | Validate retention/value: cohort reporting, capture completeness, cost limits and provider failure drills; pricing conversations | Four-week adoption/time evidence accumulating; cost per active rep/interaction reported |
| 11 | Paid continuation readiness: resolve renewal blockers, pricing/entitlement needs, customer export/handoff, operational ownership | Gate 3 evidence and concrete continuation offers; no unsupported claims |
| 12 | Pilot decision: paid continuation evidence, quality/cost/adoption report, known limitations and next-phase scope | Gate 4; recorded go, conditional go, integrate or stop decision |

Critical path: M03/04 → M05/07 → M08 → M10 → M11/12 → M13 → Gate 1 → live pilot → measured value → continuation. Brand, discovery, legal/provider readiness and evaluation proceed alongside engineering. Sandbox payments must not delay the core email loop, but remain a tracked funded deliverable.

For each sprint, split module work into independently testable stories. Estimate with the actual team; do not invent velocity. After completed sprints, use average completed points × availability and commit at most 80–85%, reserving the balance for defects and discovery. Split stories above 8 points; do not label the entire sprint table a committed backlog. If staffing/capacity is lower, reduce breadth or extend the schedule explicitly.

## 7. Initial acceptance backlog

These are story seeds with testable acceptance contracts; team sizing and implementation subtasks are required during refinement. IDs trace to modules/sprints above.

| ID | User outcome | Acceptance contract |
|---|---|---|
| US01 / M04 / S2 | As an owner, invite the right people so company data is controlled | Given an expired invite, acceptance fails; given another tenant's record ID, access is denied; when membership is revoked, subsequent actions fail; audit captures actor and workspace |
| US02 / M05–07 / S3 | As a rep, capture a permitted debrief without losing it | Given missing consent, processing stops; when connectivity drops, show queued state; retry does not create duplicate sources; original hash/timestamp remain available to authorised reviewers |
| US03 / M08 / S4 | As a reviewer, inspect trustworthy proposals | Given a claim, its cited span resolves; unsupported amount becomes unknown; conflicting readings remain visible; inference cannot become money/date/identity fact |
| US04 / M10 / S4 | As a rep, decide each proposed change | Accept/edit/reject/unknown produce distinct recorded outcomes; evidence opens at the cited span; stale deal revision blocks overwrite; unauthorised reviewer cannot apply a change |
| US05 / M11 / S5 | As a manager, preserve the quote the buyer saw | Revisions retain prior version; expired/superseded quote flags dependent draft; amounts/currency use exact representation; price changes require an authorised human |
| US06 / M12 / S5 | As a rep, approve exactly what will be sent | Preview recipient/body/attachments/amount/version; any change expires approval; withdrawn source blocks execution; server checks actor permission immediately before send |
| US07 / M13 / S5–6 | As a rep, know what happened to the message | Provider acceptance is not displayed as delivery; timeout becomes SEND_UNKNOWN; retries reconcile first; replay/crash tests demonstrate no blind duplicate send |
| US08 / M14 / S6 | As finance, distinguish claims from verified payment evidence | Screenshot remains unverified; invalid signature fails; verified event is re-queried and amount/currency/reference matched; duplicate/reversed/partial events preserve a coherent audited state |
| US09 / M18 / S6 | As an owner, exercise data control | Authorised export is complete and audited; withdrawal blocks dependent pending work; deletion covers active stores/jobs and documents backup limits; restore drill recovers a usable tenant without resurrecting forbidden processing |
| US10 / M15 / S6 | As a manager, act on today's work | Due/waiting/stale items reflect actual records; permission-filtered counts match visible items; task completion persists; failures show a retryable state without false success |
| US11 / M19 / S6 | As the team, know whether the product is ready | Held-out corpus is separate from tuning data; report sample sizes and abstention; critical scenario/tenant tests pass; failed gate prevents live onboarding |
| US12 / M20 / S7–12 | As the founder, assess actual value | Adoption denominator is enrolled reps; time includes review; capture completeness is channel-specific; cost and support effort are reported with cohort dates and exclusions |

## 8. Release gates and test coverage

Handbook targets, not observed results: raw amount/stage proposal precision ≥95%; supported citations ≥98%; accepted high-impact evidence coverage 100%; unauthorised high-risk mutations zero; sampled agreed-channel capture completeness ≥90%.

Gate 0 (S2): four qualified companies and at least two controlled-pilot commitments are targets; written terms, consent script, baseline time and handoff measures required. Gate 1 (S6): tenant isolation, evidence/approval enforcement, privacy/security review and operational rehearsals. Gate 2 (S8): dependable use by 1–2 companies and measured support/correction burden. Gate 3 (S10–11): ≥60% enrolled reps completing meaningful work weekly for four consecutive weeks, ≥50% median admin-time reduction including review, material errors no worse than baseline. Gate 4 (S12): ≥2 paid continuations or procurement-credible commitments and acceptable unit-cost path.

Required scenario suite: tenfold amount correction; ambiguous audio amount; superseded quote; payment claim plus screenshot; consent withdrawal; provider timeout/duplicate event; access across tenants. Confirm exact mapping against all seven handbook scenario narratives during Sprint 1. Also cover speaker ambiguity, negation, relative dates, conflicting sources, prompt injection, malicious uploads, revoked sessions, concurrent review, approval expiry and quota exhaustion.

Release blockers from the handbook: isolation failures; untrusted text invoking high-risk tools; payment truth from transcript/image alone; send without exact approval; continued processing after missing/withdrawn consent; acknowledgement before durable provider-event storage; failed restore or undemonstrable deletion.

Proposed performance targets from the handbook: initial compressed JS ≤200 KB, p75 first meaningful result ≤800 ms, p95 webhook acknowledgement ≤250 ms. Define device/network, payload and measurement boundary first; do not treat these as measured performance or promise them across all networks. Mobile/low-bandwidth, keyboard, screen-reader, contrast, loading/empty/error/permission-denied states are part of each flow's acceptance.

Definition of done: accepted criteria demonstrated; risk-appropriate automated checks pass; tenant/role and failure paths verified; migration/rollback impact documented; meaningful events and redacted monitoring installed; accessibility checked; staging demo and owner acceptance; no unresolved release blocker. Every sprint ends with a demo, coverage-register update and risk/decision review.

## 9. Brand implementation

Use supplied normal and reversed Klozdesk logos on suitable backgrounds, preserving aspect ratio. Proposed palette: navy #17132E, primary purple #6844E9, violet #8B5CF6, lavender #C4B5FD, off-white #F8F7FC, text #111827. Exact tokens and typography remain unapproved; choose approved typeface or validate Inter/Manrope. Do not use colour alone for evidence states. Remove prototype-only Recorm/agent-personality language from the product build; review Sparkr attribution and asset licences with the owner before changing attribution. Product copy should say “Needs your check” and show source/coverage limitations plainly.

## 10. Explicit deferred and conditional work

| Item | Treatment |
|---|---|
| Autonomous sequences, auto-close, auto-discount | Excluded from funded pilot, despite prototype examples |
| Named AI teammates, agent marketplace, general workflow builder | Not pilot requirements |
| Multi-provider enrichment waterfall | Deferred; validate a customer need before purchase/integration |
| General forecasting/report builder and broad RevOps dashboards | Deferred; pilot gets operational evidence and outcome metrics |
| WhatsApp | Official sandbox/eligibility investigation; live channel conditional on approval and consent |
| Full Gmail inbox, broad Microsoft/calendar/Zoom/Slack sync | Separate scoped work; selected email and one approved-send route first |
| Live settlement/refunds, many payment adapters | Excluded; one test adapter and unverified receipt workflow only |
| Native mobile, GSM/live-call recording, enterprise SSO, ERP projects | Outside funded scope |
| CRM replacement/migration | Minimal import/export first; specific CRM connector requires separate mapping/conflict scope |
| Subscription billing automation | Decide after pricing validation; manual pilot invoicing can precede a billing system |
| Multi-country/multi-language expansion | Separate discovery and funding |

## 11. Decisions, risks and completeness control

Confirmed: the repository interface is the template for Klozdesk. Resolve before sprint commitments: initial vertical/workflow; available team and start date; funding envelope; who owns price/quote edits; first speech/model/email/payment providers; approved brand/font; required CRM coexistence; hosting/residency/retention requirements; pilot/customer access; evaluation corpus permissions and minimum sample sizes; recovery objectives and support coverage. Founder owns scope/commercial decisions, lead owns architecture, UX owns design, QA owns evaluation, and counsel owns legal review.

Highest risks: scope drift toward a full CRM; unconfirmed staffing; review effort erasing time savings; numeric/speaker errors; accidental send/payment mutation; tenant leak; provider approval delays; missing data rights; unsustainable inference/support costs; customers declining paid continuation. Review each weekly with owner, trigger, mitigation and next evidence date. Preserve fallback capture through voice/text/upload when provider approval slips.

To prevent omissions, every new requirement receives a source reference, module ID, story ID, owner, priority, dependency, acceptance test, planned sprint and status (proposed/ready/in progress/verified/deferred). No screen is “done” solely because it renders. No module is “done” until permissions, persisted data, failure/recovery behavior, observability and lifecycle effects are accounted for. Maintain a decision log for scope changes and regenerate sprint capacity after them.

Next refinement deliverables: full visual/Figma interaction audit and template component extraction map; complete handbook scenario reconciliation; detailed Sprint 1–2 stories and sizing; provider feasibility records; UX state inventory; entity/permission/state-transition diagrams; baseline evaluation protocol. These are named work items, not hidden assumptions of completion.
