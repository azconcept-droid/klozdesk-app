# Klozdesk — Product Specification, Epics & User Stories
**Living Engineering & Product Handbook (Synced to `main` · Commit `ad454ce` · PR #9)**

> [!NOTE]
> **Purpose of this document:** Give our backend, QA, and product teams one enjoyable, crystal-clear source of truth covering **everything currently live in the frontend**, **all recent P0 / P1 / P2 and PR #7–#9 updates**, **exact role permissions**, **API & data contracts**, and **accessibility/mobile standards** — so nothing is missed and frontend + backend stay 100% aligned.

---

## 1. How Klozdesk Works (The 2-Minute Mental Model)

Klozdesk is a **commercial governance and sales execution platform** built for high-ticket B2B teams (₦30M–₦250M+ and `$25k–$150k+` deals across Solar/Power EPCs, Enterprise IT Distributors, Industrial Equipment, and Telecom/Fiber).

Unlike traditional CRMs where reps overwrite numbers freely and Finance chases WhatsApp screenshots, Klozdesk follows **one golden rule**:

> [!IMPORTANT]
> **Nothing on a deal changes silently.** Every commercial fact starts as **Evidence** (voice note, text debrief, WhatsApp/email intake) → becomes a **Source-Linked Proposal** → passes through **Human Review** (enforced by role and FX-aware sign-off rules on both client and server) → updates **Approved Truth** → drives **Finance verification**, **Sales-to-Ops Handover**, **ERP exports & payouts**, and the **Friday MD Summary**.

```mermaid
flowchart LR
    A["1. Capture\n(Voice / Text / WhatsApp)"] --> B["2. AI Suggest\n(Quote-Grounded)"]
    B --> C["3. Review Inbox\n(Role & FX Guardrails)"]
    C --> D["4. Deal Room\n(Approved Facts & Contacts)"]
    D --> E["5. Payment Milestones\n(Scheduled -> Claimed -> Verified + Receipts)"]
    E --> F["6. Close Won / Lost\n(Manager/Owner Lock)"]
    F --> G["7. Handover, MD Summary\n& ERP Sync"]
```

### Catch-Up Box: What Changed Recently (P0–P2 & PR #6–#9)
If your backend work started earlier, here is the exact list of **new capabilities now live on `main`** that you should be aware of:
1. **Unified Payment Milestones (`paymentMilestones[]`)**: Supports `scheduled`, `claimed`, and `verified` statuses; feeds Finance's `Today` triage (`handoff_gap`), bell notifications, Deal Room badge, and Friday MD Summary.
2. **FX-Aware Sign-Off Guardrails & AI Extraction**: `USD`, `GBP`, and `EUR` amounts are converted to NGN equivalents (`USD: 1600`, `GBP: 2050`, `EUR: 1750`, customizable in `policy.fxRates`) before checking the workspace `signoffAmount` (default `₦50,000,000`). `POST /api/suggest` now accepts optional `currency`.
3. **Rep `Request close` + Deal Closure Governance**: Reps/Finance can submit a `close request` proposal into `Review` (locked to Manager/Owner). Accepting closes the deal atomically. Direct closures (`Won`/`Lost`) and `Reopen` require confirmation, support a `competitor` field when `lossReason === "Competitor"`, and write `deal_outcome` audit entries to `reviewHistory`.
4. **Post-Won Sales-to-Ops Handover (`opsHandover`)**: Closed Won deals surface an interactive 4-item handover checklist, Ops/Technical Lead name, target kickoff date, bell reminder, and 1-click WhatsApp brief.
5. **Upgraded `Friday MD summary`**: Supports `This week` (7-day rolling) vs. `All time`, shows **Pending Finance verification** (cash in transit), displays **Closed Won / Lost monetary totals by currency**, and includes a selectable manual-copy preview.
6. **Atomic Batch Routine Approvals**: `Approve N routine notes` commits all eligible low-risk proposals in **one single `PUT /api/workspace` request** (eliminating sequential 409 revision collisions).
7. **Mobile Field Safety & Plain-English UI**: 10:30 warning + 11:45 auto-stop on voice recording, in-memory audio retry on upload failure, Nigerian shorthand parsing (`42.5M`, `500k`, `1.2B`), 1-tap WhatsApp links on `Key contacts` with delete confirmation, clean rep sidebar (hides `Agents`/`Integrations`) and Finance sidebar (hides `Agents`, keeps `Integrations` for ERP exports & webhooks), and plain-English labels (no raw `COVERAGE_STALE` / `MISSING_APPROVAL` strings in UI).
8. **Redesigned Settings Ecosystem, `KdSelect` Live Search & Native `KdConfirmModal` (PR #7–#8 & `416e3fd`)**: Grouped-rail Settings with outer-well cards & KPI tiles, user avatar & company logo uploads, configurable FX rates (`policy.fxRates`), granular notification toggles, NDPR privacy card, searchable `KdSelect` dropdowns (auto live-search on 5+ options), redesigned role cards, and custom native `<dialog>` `KdConfirmModal` replacing all browser `window.confirm` popups.
9. **Payment Receipt Attachment Upload (`KdReceiptModal`, PR #9)**: Attach compressed PNG/JPEG/WebP images or PDFs (`≤ 220 KB` raw / `320,000`-char data URL cap) onto payment milestones; inspect, download, replace, remove, or click **Verify payment** directly inside native `<dialog>` `KdReceiptModal` (with Blob-backed PDF preview and mobile fallback); enforced by a `940 KB` client / `1 MiB` server workspace budget guard and Finance/Owner immutability lock on verified milestones.
10. **WhatsApp Bot & Android PWA Direct Share (PR #9)**: **Path A (Direct Share)** via root `public/sw.js` + `manifest.webmanifest` `share_target` caches shared WhatsApp audio/text (up to `3.2 MB`) into `klozdesk-share-target-v1`, redirects to `/capture?share-target=1`, auto-transcribes via `/api/transcribe`, and matches the deal. **Path B (Meta WhatsApp Cloud API Bot)** at `/api/public/whatsapp-webhook` verifies `X-Hub-Signature-256`, resolves reps fail-closed by Settings phone number (blocking ambiguous multi-workspace phone collisions), respects `settings.agents.extract`, transcribes voice notes with Gemini, and inserts strictly into `public.ingest_events (status='new')` — never auto-approves.
11. **ERP & Accounting Integrations (QuickBooks, Sage, TallyPrime, SAP + Outbound Webhook, PR #9)**: 1-click exports (`QuickBooks Online CSV`, `Sage 50/Evolution Audit Trail CSV`, balanced `TallyPrime XML Voucher`, balanced double-entry `SAP Business One / S/4HANA Journal CSV`) plus an HMAC-SHA256 signed **ERP Outbound Webhook** (`milestone.verified`, `deal.won`) and `POST /api/erp-webhook-test` with canonical IPv4/IPv6 + DNS SSRF protection.

---

## 2. User Roles & Permissions Matrix (RBAC)

Klozdesk enforces **four workspace roles** on both client UI and server (`src/lib/klozdesk-rules.ts` → `checkSave()` + Supabase RLS/RPCs):

| Role | Typical Person | Primary Goal in Klozdesk | Sidebar Visibility |
|---|---|---|---|
| **`owner`** | Managing Director / Founder | Full governance, billing, invites, guardrails, executive visibility | Full workspace |
| **`manager`** | Sales Manager / Commercial Lead | Standup coaching, high-value sign-offs, deal closures, handovers, ERP exports | Full workspace (no billing/guardrail edits) |
| **`finance`** | Finance Officer / Accountant | Cash control, milestone verification, receipt audits, ERP exports & payout webhooks | Hides `Agents` (sees `Integrations` for ERP exports & webhooks) |
| **`rep`** | Field Sales Rep / AE / *(temp Ops)* | Fast mobile voice capture, WhatsApp shares, contacts, logging payment claims + receipts | Hides `Agents` & `Integrations` |

### Detailed Action Permission Matrix

| Capability / Action | `owner` | `manager` | `finance` | `rep` | Server Enforcement |
|---|:---:|:---:|:---:|:---:|---|
| Create deals & add/remove `Key contacts` | ✅ | ✅ | ✅ | ✅ | `PUT /api/workspace` |
| Capture debriefs (text, voice, audio upload, AI suggest) | ✅ | ✅ | ✅ | ✅ | `/api/transcribe`, `/api/suggest`, `/api/workspace` |
| Share / forward WhatsApp voice notes & messages to Capture | ✅ | ✅ | ✅ | ✅ | PWA `share_target` + `/api/public/whatsapp-webhook` (matched by Settings phone) |
| Approve routine non-money fields (`requirement`, `next action`, `decision date`) | ✅ | ✅ | ❌ | ✅ | `checkSave()` — Finance approves money fields only |
| Approve money fields **below** `signoffAmount` (FX-aware) | ✅ | ✅ | ✅ | ✅ | `checkSave()` |
| Approve money fields **≥ `signoffAmount`** (e.g. `₦50M` or `$65k`) | ✅ | ✅ | ❌ | ❌ | `checkSave()` |
| Approve stage move to **`Committed`** | ✅ | ✅ | ❌ | ❌ | `checkSave()` |
| Approve **Disputes** (undo an approved fact) | ✅ | ✅ | ❌ | ❌ | `checkSave()` |
| Log **`Claimed`** payment milestone / Mark `Scheduled` as paid | ✅ | ✅ | ✅ | ✅ | `PUT /api/workspace` |
| Attach / replace / remove receipt on **unverified** milestone | ✅ | ✅ | ✅ | ✅ | `PUT /api/workspace` + `canManageMilestoneReceipt()` |
| Create **`Scheduled`** (upcoming unpaid) payment milestone | ✅ | ❌ | ✅ | ❌ | UI + `canVerifyPayment()` |
| **Verify** customer payment (milestone or legacy claim) | ✅ | ❌ | ✅ | ❌ | `checkSave()` — Finance or Owner only |
| Edit/remove **verified** milestone, modify verified receipt, or delete deal with verified payment | ✅ | ❌ | ✅ | ❌ | `checkSave()` immutability lock — Finance or Owner only |
| Export ERP accounting files (QuickBooks, Sage, TallyPrime, SAP) | ✅ | ✅ | ✅ | ❌ | `canExportErp()` |
| Configure / test ERP Outbound Webhook & read webhook secret | ✅ | ✅ | ✅ | ❌ | `canConfigureErpWebhook()`, `GET /api/workspace` strips `erpWebhook`, `/api/erp-webhook-test` |
| Close deal (`Closed Won` / `Closed Lost`) or `Reopen deal` | ✅ | ✅ | ❌ | ❌ | `checkSave()` — Manager or Owner only |
| Submit **`Request close`** (goes to `Review` for Manager/Owner) | — | — | ✅ | ✅ | `checkSave()` — `close request` locked to Manager/Owner |
| Reassign deals (single or bulk offboarding handover) | ✅ | ✅ | ❌ | ❌ | `checkSave()` + `canReassignDeals()` |
| Edit post-Won **Sales-to-Ops Handover** checklist | ✅ | ✅ | ✅ | ✅ | `PUT /api/workspace` |
| Snooze `Today` risk signals (`rep` capped at 14 days) | ✅ | ✅ | ✅ | ✅ (≤14d) | `createRiskSnooze()` |
| Invite / remove teammates & manage billing | ✅ | Request helper | ❌ | ❌ | `/api/team` (Owner RPC) |
| Edit `signoffAmount`, `fxRates`, & export workspace JSON | ✅ | ❌ | ❌ | ❌ | `checkSave()` + `/api/export` |

---

## 3. Product Epics & User Stories

---

### Epic 1: Authentication, Onboarding & Team Access
**Goal:** Get a Nigerian B2B sales team from signup to a governed, multi-role workspace in under 3 minutes.

#### Story 1.1 — Account Signup, Sign-In & Nigerian-Localized Onboarding
- **As a** new workspace founder (`owner`), **I want to** sign up, select my industry (e.g., `Solar & EPC`, `Software & Agencies`, `Real estate`, `Logistics`), and land with a sensible `₦50,000,000` default sign-off guardrail, **so that** my workspace matches local high-ticket commercial norms immediately.
- **Acceptance Criteria:**
  - **Given** a new user completes `/api/signup`, **When** they complete or skip the onboarding flow, **Then** `workspace.data.onboarding` stores `{ industry, status, referralSource?, referralDetail? }` and `policy.signoffAmount` defaults to `50_000_000`.
  - **Given** an unauthenticated user visits `/app`, **When** session validation fails, **Then** they are shown the sign-in screen without leaking any workspace data.

#### Story 1.2 — Team Invitations & Multi-Workspace Switching
- **As a** Workspace Owner (`owner`), **I want to** batch-invite up to 25 teammates by email with assigned roles (`manager`, `finance`, `rep`), **so that** each person gets exact role-scoped access.
- **As a** Sales Manager (`manager`), **I want** a 1-click **Ask owner to invite rep** helper on `Money & Team`, **so that** I can quickly send the owner a pre-filled invite request without hitting a dead end.
- **Acceptance Criteria:**
  - **Given** an `owner` submits `action: "invite_batch"` to `POST /api/team`, **When** emails are valid and deduplicated (max 25), **Then** invitations are persisted via `workspace_invitation_command`, emails are dispatched (if `RESEND_API_KEY` is configured), and invited users see pending invites in their inbox (`accept_inbox` / `decline_inbox`).
  - **Given** a non-owner calls `invite_batch` or `remove`, **Then** the server rejects with `403`.

---

### Epic 2: Field-First Evidence Capture & Mobile Voice Safety
**Goal:** Let field reps capture rich site visits and client calls on 390px smartphones over unstable Nigerian mobile data without losing work.

#### Story 2.1 — Live Mobile Voice Debrief with Cliff Protection & Retry
- **As a** Field Sales Rep (`rep`), **I want to** record up to ~12 minutes of voice debriefs after a site visit and never lose my audio if I talk too long or my MTN/Airtel signal drops during upload, **so that** I trust Klozdesk on the road.
- **Acceptance Criteria:**
  - **Given** a rep is recording a voice note (`24 kbps` Opus/WebM/MP4, max `3.2 MB`), **When** recording reaches **10:30 (`630s`)**, **Then** a gentle warning banner and toast alert them that recording will auto-save at 11:45.
  - **Given** recording reaches **11:45 (`705s`)**, **Then** Klozdesk automatically stops recording and sends the audio to `POST /api/transcribe`.
  - **Given** `POST /api/transcribe` fails due to network drop, **Then** the audio blob is retained in memory and a **Retry transcription** button appears beside the error message until transcription succeeds.
  - **Given** a rep already has a WhatsApp voice note (`.ogg`, `.opus`, `.m4a`, `.mp3`, `.wav`, `.webm`), **When** they tap **Upload audio**, **Then** it transcribes and appends cleanly to the debrief text box.

#### Story 2.2 — Currency-Aware AI Field Suggestions with Exact Quote Grounding
- **As a** Sales Rep (`rep`) working on a `USD` or `NGN` deal, **I want** **Suggest fields with AI** to extract proposed values in my deal's currency and attach the exact verbatim quote from my debrief, **so that** AI never hallucinates or converts dollars into Naira.
- **Acceptance Criteria:**
  - **Given** a deal has `currency: "USD"`, **When** the user clicks **Suggest fields with AI**, **Then** the client sends `{ workspaceId, text, fields, currency: "USD", today }` to `POST /api/suggest`.
  - **Given** the AI returns suggestions, **When** `cleanSuggestions()` runs on the server, **Then** any suggestion whose `quote` does not match the source text (punctuation-normalized via `verifyQuoteGrounding`) or targets an unknown field is **dropped** before reaching the UI.
  - **Given** a user submits **Capture debrief**, **Then** explicit permission consent (`consent: true`) is required, and every extracted field becomes a `pending` proposal — **never auto-approved**.

#### Story 2.3 — Offline Draft Resilience & Multi-Channel Intake
- **As a** Rep (`rep`), **I want** typed debriefs to survive offline drops and external WhatsApp/email intake events to land in an **Incoming evidence** queue, **so that** no customer update is lost.
- **Acceptance Criteria:**
  - **Given** the device goes offline, **Then** a plain-English banner confirms *"You are offline. Keep typing. Your notes stay on this device and save once you reconnect."*
  - **Given** an external bridge posts to `POST /api/public/ingest` with a valid intake key, **Then** the event appears under **Incoming evidence** for one-click **Use as debrief** or **Dismiss**.

#### Story 2.4 — WhatsApp Direct Share (Android PWA) & Official WhatsApp Cloud API Bot
- **As a** Field Sales Rep (`rep`) or Manager, **I want to** either long-press a WhatsApp voice note/message on Android → **Share → Klozdesk** (Path A, works without Meta API setup) or forward voice notes and messages to our official **Klozdesk WhatsApp Bot** (Path B), **so that** field updates are automatically transcribed and matched to the right deal in Capture without leaving WhatsApp workflows.
- **Acceptance Criteria:**
  - **Path A — Android PWA Direct Share (`manifest.webmanifest` + `public/sw.js`):**
    - **Given** Klozdesk is installed on Android (`icon-192.png`, `icon-512.png`, `vercel.json` `Service-Worker-Allowed: /`), **When** a user shares text or audio (`.ogg`, `.opus`, `.m4a`, `.mp3`, `.wav`, `.aac`, `.webm`, `.3gp`, `.amr`, `.txt`, up to `3.2 MB`) to `/share-target`, **Then** `public/sw.js` stores the payload in Cache API (`klozdesk-share-target-v1`, 15-minute TTL, never caching `/api/*`) and responds with a 303 redirect to `/capture?share-target=1`.
    - **Given** `/capture?share-target=1` loads while signed in, **Then** `consumePendingShareTarget()` reads and clears the cache immediately, transcribes any shared audio via `POST /api/transcribe` (respecting `agents.extract`), matches the best non-sample deal via `matchDealFromText()`, and displays a dismissible `shareTargetNotice` banner (`Shared from WhatsApp · matched to <company>`).
  - **Path B — Official Meta WhatsApp Cloud API Bot (`/api/public/whatsapp-webhook`):**
    - **Given** a webhook handshake (`GET /api/public/whatsapp-webhook`), **When** `hub.mode === "subscribe"` and `hub.verify_token` timing-safe matches `WHATSAPP_VERIFY_TOKEN`, **Then** it echoes `hub.challenge` (`text/plain; charset=utf-8` + `X-Content-Type-Options: nosniff`); missing `WHATSAPP_VERIFY_TOKEN` fails closed (`503`).
    - **Given** an incoming Meta webhook `POST` (`≤ 256 KB`), **Then** `verifyWhatsAppSignature()` validates `X-Hub-Signature-256` with `WHATSAPP_APP_SECRET` (`503` if unset, `401` if invalid) before reading messages.
    - **Given** a sender's normalized phone (`0803...` → `234803...`) resolves via `findRepAndWorkspaceByPhone()`, **When** multiple active accounts share the same unverified phone, **Then** Klozdesk fails closed with `status: "ambiguous_sender"` (never leaks cross-tenant data); if `settings.agents.extract === false`, voice messages return `extraction_paused` without calling Meta Graph or Gemini.
    - **Given** a matched rep's WhatsApp audio message (`mediaId`) and configured `WHATSAPP_ACCESS_TOKEN`, **Then** `downloadWhatsAppMedia()` validates the Meta CDN host (`isTrustedMetaMediaUrl`) up to `3.2 MB`, Gemini transcribes the audio, `findRepAndWorkspaceByPhone()` re-runs with the transcript text, and `ingest_events` inserts `{ channel: "whatsapp", status: "new", external_id: msg.id, deal_hint }` — **never auto-approving** — with an optional rep-only acknowledgement reply (`sendWhatsAppRepAck`).

---

### Epic 3: Human-in-the-Loop Review Inbox & FX-Aware Guardrails
**Goal:** Give Managers, Finance, and Reps a fast, conflict-free approval workbench that catches high-value risks across every currency.

#### Story 3.1 — FX-Aware High-Value Sign-Off Guardrail
- **As a** Sales Manager (`manager`), **I want** foreign-currency deals (`USD`, `GBP`, `EUR`) to be checked against our `₦50M` sign-off threshold using NGN-equivalent reference rates, **so that** a `$65,000` (~₦104M) deal cannot bypass manager approval.
- **Acceptance Criteria:**
  - **Given** `policy.signoffAmount = 50_000_000` and `DEFAULT_FX_TO_NGN = { NGN: 1, USD: 1600, GBP: 2050, EUR: 1750 }`, **When** a `rep` or `finance` attempts to approve `$65,000` (or `"65000"` on a `USD` deal), **Then** both `KlozRules.canDecide()` (client) and `KlozRules.checkSave()` (server) block it with *"Amounts of NGN 50,000,000 or more (USD equivalent) need manager sign-off."*
  - **Given** a `manager` or `owner` approves the same `$65,000` proposal, **Then** it succeeds and updates `reviewedFields["<dealId>:amount"]` + `reviewHistory`.

#### Story 3.2 — Synchronized Review Queue Filtering & Atomic Batch Routine Approvals
- **As a** Sales Manager (`manager`), **I want** `High risk` and `Money` filter tabs to filter both the left `Waiting` rail and the main proposal cards, and **Approve N routine notes** to save in one atomic request, **so that** I clear my inbox in seconds without colliding with teammates.
- **Acceptance Criteria:**
  - **Given** 7 pending proposals (3 high-risk/money, 4 routine), **When** the user clicks **High risk** or **Money**, **Then** both `reviewQueueItems` (left rail) and `evidenceProposals` (right detail cards) show only matching proposals; if 0 match, an inline notice with a **Show all** button appears.
  - **Given** a user clicks **Approve N routine notes**, **Then** `reviewProposalsBatch()` processes only low-risk, non-money, non-stage, non-dispute proposals inside **one single `PUT /api/workspace` call** (1 revision bump).
  - **Given** all proposals are cleared, **Then** the Inbox Zero card celebrates with the green approval-rate pill (`N approved · X% approval rate`).

#### Story 3.3 — Disputing an Approved Fact (Reversible Truth)
- **As any** workspace member, **I want to** dispute an approved fact with a mandatory reason, **so that** errors can be challenged without silently rewriting history.
- **Acceptance Criteria:**
  - **Given** a user clicks **Dispute this change** on a `reviewHistory` entry, **Then** a new `pending` proposal (`kind: "dispute"`) is created to restore the prior value, locked to `manager` or `owner` sign-off.

---

### Epic 4: Deal Room, Multi-Currency Pipeline & Buying Committee
**Goal:** Provide one calm, trustworthy Deal Room per opportunity with zero silent FX mixing and 1-tap Nigerian field communication.

#### Story 4.1 — Multi-Currency Pipeline & Deal Room
- **As a** Commercial Lead (`manager`), **I want** Naira (`₦`), Dollar (`$`), Pound (`£`), and Euro (`€`) deals to remain cleanly separated in pipeline totals (e.g., `₦145,000,000 · $65,000`), **so that** management never sees distorted numbers from stale FX assumptions.
- **Acceptance Criteria:**
  - **Given** active live deals in multiple currencies, **When** pipeline, stage column, or `By rep` totals render, **Then** `groupTotalsByCurrency()` formats each active currency separately and excludes `sample: true` and `closedStatus` (`won`/`lost`) deals.
  - **Given** a rep clicks a stage in the Deal Room progress bar, **When** they propose moving to `Committed`, **Then** it enters `Review` locked for Manager/Owner sign-off.

#### Story 4.2 — Buying Committee (`Key contacts`) with 1-Tap WhatsApp & Safe Deletion
- **As a** Field Sales Rep (`rep`), **I want to** store multiple stakeholders (MD, Procurement, Facility Engineer) on a deal with 1-tap **WhatsApp**, **Call**, and **Email** buttons — and a custom confirmation modal before deleting a contact, **so that** I can message clients directly without accidentally wiping contacts in traffic.
- **Acceptance Criteria:**
  - **Given** a contact has phone `"0803 123 4567"`, **Then** Klozdesk generates `https://wa.me/2348031234567` (converting 11-digit Nigerian `0...` numbers to `234...`) and renders a WhatsApp icon button beside Call and Email.
  - **Given** a user taps the `×` Remove icon on a contact, **Then** the native `<dialog>` `KdConfirmModal` (`Remove <name> from Key contacts?`) must be accepted before deletion.

#### Story 4.3 — Pre-Call Battle Card (`Prep for call`)
- **As a** Rep or Manager, **I want** a 1-click **Prep for call** drawer summarizing approved facts, verified buyer quotes, open gaps (including unverified payment milestones and overdue actions), and the Workspace Sales Playbook, **so that** I walk into negotiations prepared.
- **Acceptance Criteria:**
  - **Given** the user clicks **Prep for call**, **Then** `buildCallBattleCard()` displays confirmed facts, recent quotes, gaps to clarify, and a **Copy brief** button.

---

### Epic 5: Unified Payment Milestones & Finance Cash Control
**Goal:** Eliminate "customer says they paid" confusion with strict separation of duties between Sales and Finance.

#### Story 5.1 — Logging & Scheduling Payment Milestones with Nigerian Shorthand
- **As a** Rep or Manager, **I want to** log mobilization/tranche payments using natural Nigerian shorthand (`42.5M`, `15m`, `500k`, `1.2B`) with a numeric keypad on mobile, **so that** I log accurate figures quickly without typing eight zeros.
- **As a** Finance Officer (`finance`) or `owner`, **I want to** create **`Scheduled`** (upcoming unpaid) payment milestones alongside `Claimed` ones, **so that** the payment schedule is visible before the customer transfers funds.
- **Acceptance Criteria:**
  - **Given** a user types `42.5M` into the milestone amount input (`inputmode="decimal"`), **When** saved, **Then** it parses to `42500000` (and malformed inputs like `42abc` are rejected with a clear validation error).
  - **Given** Finance/Owner saves a milestone with `status: "scheduled"`, **Then** it renders a neutral `Scheduled` pill, does **not** trigger Finance's urgent `handoff_gap` alert or Friday MD cash-in-transit total, and shows a **Mark paid** button for Sales and **Verify** for Finance.
  - **Given** Sales logs a `claimed` milestone (or taps **Mark paid** on a scheduled one), **Then** Deal Room's top badge immediately switches to **`Awaiting Finance verification`**, Finance's `Today` triage flags `handoff_gap` at the top, and Finance gets a bell notification.

#### Story 5.2 — Finance-Only Verification Lock & Balance Reconciliation
- **As a** Finance Officer (`finance`), **I want** only `finance` and `owner` to be able to verify customer payments, and for Deal Room totals (`Deal value`, `Verified paid`, `Balance`) to reconcile automatically against the approved deal amount, **so that** sales reps can never self-verify bank receipts.
- **Acceptance Criteria:**
  - **Given** a `rep` or `manager` views an unverified milestone, **Then** no `Verify` button is shown, an RBAC lock banner explains *"Only Finance or the workspace owner can verify customer payment receipts"*, and any forged API save attempting to set `status: "verified"` is rejected by `checkSave()`.
  - **Given** `finance` or `owner` clicks **Verify**, **Then** `status` updates to `verified` with `verifiedBy` and `verifiedAt`, updating `Verified paid`, `Balance`, and `Friday MD summary` immediately.

#### Story 5.3 — Payment Receipt Attachment Upload & Finance Preview Modal (`KdReceiptModal`)
- **As a** Field Rep, Manager, or Finance Officer, **I want to** attach bank transfer screenshots or PDF receipts to any payment milestone and preview them side-by-side before verifying — while locking verified milestones and receipts against edits, **so that** Finance never chases proof across WhatsApp chats.
- **Acceptance Criteria:**
  - **Given** a user uploads a PNG, JPEG, or WebP receipt (up to `10 MB` raw), **Then** `KdReceiptUtils.prepareReceiptFile()` compresses it aspect-ratio safely on an HTML Canvas with a white background (targeting `120,000` chars, hard cap `320,000` chars); uploaded PDFs validate the `%PDF-` magic header (`JVBERi0`) and enforce a `≤ 220 KB` (`225,280`-byte) raw / `320,000`-char cap.
  - **Given** a workspace payload would exceed the `940 KB` client guard (server `1 MiB` limit), **Then** upload is blocked gracefully before `PUT /api/workspace`, and `paymentMilestone` Zod validation rejects malformed MIME prefixes or orphaned `receiptUploadedBy`/`receiptUploadedAt` metadata without `receiptData`.
  - **Given** a milestone has an attachment, **When** any member clicks **View receipt**, **Then** native `<dialog>` `KdReceiptModal` displays the image or Blob-backed PDF `<iframe>` (with `Open PDF` / `Download` controls and strict `URL.revokeObjectURL()` cleanup on unmount/change), lets eligible roles replace/remove via `KdConfirmModal`, and shows **Verify payment** directly in the footer for `finance` or `owner`.
  - **Given** a milestone has `status === "verified"`, **Then** `canManageMilestoneReceipt()` and server `checkSave()` prevent `rep` and `manager` from modifying receipts, altering verified amounts/fields, removing verified milestones, or deleting any deal containing a verified payment.

---

### Epic 6: Deal Closure Governance (`Won` / `Lost` / `Request Close` / `Reopen`)
**Goal:** Keep active pipeline clean and honest while preserving full auditability of every win, loss, competitor, and reopen.

#### Story 6.1 — Rep `Request close` Workflow
- **As a** Sales Rep (`rep`), **I want** a **Request close** button on open deals so I can ask my Manager to mark a deal Won or Lost (with loss reason, competitor, and context) directly inside Klozdesk, **so that** I don't have to chase them on WhatsApp.
- **Acceptance Criteria:**
  - **Given** a `rep` or `finance` submits **Request close** (Won or Lost + reason/competitor/note), **Then** a `pending` proposal (`field: "close request"`) is created in `Review`, locked to `manager` or `owner`.
  - **Given** a `manager` or `owner` accepts the `close request` in `Review`, **Then** the proposal is accepted **and** the deal's `closedStatus`, `closedAt`, `closedBy`, `lossReason`, `competitor`, and `lossNote` are updated atomically in the same save.

#### Story 6.2 — Manager/Owner Direct Closure, Competitor Tracking, Confirmation & Audit Log
- **As a** Sales Manager (`manager`), **I want** a grouped **Close deal** popover (dismissible on outside click), native `KdConfirmModal` prompts before marking **Closed Won** or **Reopen deal**, 7 Nigerian loss reasons (`Price`, `FX jump`, `Payment terms`, `Delayed quote`, `Went silent`, `Competitor`, `Other`) with a dedicated **Competitor name** input, and automatic audit logging, **so that** closures are deliberate and auditable.
- **Acceptance Criteria:**
  - **Given** a manager selects `Competitor` in the loss panel, **Then** a `Competitor name` input appears and persists to `deal.competitor` (surfaced in the Closed Lost banner and `Friday MD summary`).
  - **Given** a manager clicks **Mark Closed Won** or **Reopen deal**, **Then** `KdConfirmModal` runs first (warning before clearing loss notes on reopen; zero browser `window.confirm` popups), and every close/reopen appends a `kind: "deal_outcome"` record to `reviewHistory`.
  - **Given** a deal is closed (`won` or `lost`), **Then** it is immediately excluded from active pipeline totals, `Today` risk triage, and `By rep` live counts, and appears under `Deals → Closed`.

---

### Epic 7: Post-Won Sales-to-Ops Handover & Rep Offboarding Continuity
**Goal:** Ensure zero context is lost when a deal moves from Sales to Engineering/Operations — or when a rep leaves the company.

#### Story 7.1 — Post-Won Sales-to-Ops Handover Checklist & Enriched Win Note
- **As a** Sales Manager or Technical Lead, **I want** a **Sales-to-Ops handover** checklist card to appear automatically when a deal closes Won — plus a 1-click **Copy Ops handover** brief and an enriched **Copy win note**, **so that** installation teams get approved scope, site location, contacts, and mobilization status immediately.
- **Acceptance Criteria:**
  - **Given** `deal.closedStatus === "won"`, **Then** the Deal Room renders the **Sales-to-Ops handover** card beneath the green Closed Won banner with `Ops / Technical Lead`, `Target kickoff date`, and 4 persisted checklist items (`scope`, `contacts`, `mobilization`, `siteAccess`).
  - **Given** fewer than 4 checklist items are complete on a recently Won deal, **Then** a bell notification (`Ops handover · X/4 ready`) reminds the team until complete.
  - **Given** the user clicks **Copy Ops handover** or **Copy win note**, **Then** a clean WhatsApp-ready brief including site location, approved scope, deal value, Finance-verified paid + remaining balance, and key contacts is copied to clipboard.

#### Story 7.2 — "Rep Leaves, Pipeline Stays" (1-Click Deal Reassignment & Handover SLA)
- **As a** Manager or Owner, **I want to** bulk-reassign a departing rep's active deals (and flag pending proposals with `handoverFlag: true`) with a 48-hour incoming-owner acknowledgement SLA, **so that** no customer falls through the cracks during staff turnover.
- **Acceptance Criteria:**
  - **Given** an owner removes a teammate with active deals or reassigns from Deal Room / `Money & Team`, **Then** `planHandover()` reassigns selected deals atomically, records a `handover` history entry, and generates a `Handover Brief` on each deal until acknowledged (`acknowledgeHandover()`).

---

### Epic 8: Executive Command Center (`Today`, `By Rep`, `Friday MD Summary`, Alerts & Kloza AI)
**Goal:** Cut morning standups from 35 minutes to 10 minutes and give the MD a truthful 20-second Friday WhatsApp brief.

#### Story 8.1 — Decluttered `Today` & 6-Signal Deterministic Risk Triage
- **As a** Sales Manager or Finance Officer, **I want** `Today` to prioritize the top 5 highest-severity risks tailored to my role (with `Snooze` requiring a reason + future date) and show a permanent **`By rep`** standup card in the right rail, **so that** I run standup from one screen.
- **Acceptance Criteria:**
  - **Given** live open deals, **Then** `computeExecutiveRiskTriage()` evaluates 6 signals: `unapproved_high_value` (FX-aware, severity 100), `handoff_gap` (unverified claimed milestones / legacy claims, severity 90), `silent_stall` (80), `handover_sla` (75), `overdue_commitment` (70), and `citation_blindspot` (50).
  - **Given** `role === "finance"`, **Then** `prioritizeTriageForRole()` puts `handoff_gap` items first.
  - **Given** a manager clicks any rep row in **`By rep`**, **Then** Klozdesk navigates straight to `Deals` filtered to that rep (`dealScope: "live"`).

#### Story 8.2 — Upgraded `Friday MD summary` (Weekly Scope, Cash in Transit & Won/Lost Totals)
- **As a** Sales Manager or MD (`owner`), **I want** the **Friday MD summary** modal to toggle between **This week** (last 7 days) and **All time**, show **Finance-verified cash in bank**, **Pending Finance verification (cash in transit)**, **Closed Won & Closed Lost monetary totals by currency**, competitor loss breakdown, and a selectable manual-copy text preview, **so that** I paste a complete executive update into WhatsApp in one click.
- **Acceptance Criteria:**
  - **Given** `mdSummaryRange === "week"` (default), **Then** verified receipts and Closed Won/Lost deals are filtered to the rolling 7-day window; switching to **All time** includes cumulative workspace totals.
  - **Given** clipboard write is blocked on a mobile browser, **Then** the user can expand **Preview & manual copy** and copy the plain-text summary directly.

#### Story 8.3 — In-App Bell Notifications & Kloza AI Assistant
- **As any** workspace member, **I want** targeted bell alerts for pending sign-offs, unverified/verified payment milestones, recent closures, and incomplete Ops handovers — plus **Kloza** (`Ctrl+K` / floating button) to answer natural-language pipeline questions grounded in approved facts, **so that** I never miss a handoff.
- **Acceptance Criteria:**
  - **Given** a user queries Kloza (`POST /api/kloza`), **Then** Kloza answers strictly from workspace context and **never auto-approves** or mutates workspace state.

---

### Epic 9: Customer Outreach, Knowledge Playbook & Real-Time Sync
**Goal:** Draft grounded customer emails from approved facts and keep concurrent teammates smoothly synchronized.

#### Story 9.1 — Grounded Customer Email Drafts (Plain-English States)
- **As a** Rep or Manager, **I want** Deal Room → `Outreach` to draft customer emails strictly from approved facts, warn me if facts changed since the last copied email, and show clear plain-English status labels (`Approval needed`, `Ready to copy`, `Copied · send from your mail app`, `Delivery unconfirmed`), **so that** I never email unapproved pricing or see confusing developer codes.

#### Story 9.2 — Knowledge Base, Sales Playbook & Optimistic Real-Time Sync
- **As a** Workspace Team, **I want** a central `Knowledge` hub (documents + Sales Playbook rules fed into Pre-Call Brief and Kloza) and real-time workspace updates (`GET /api/realtime-token` + Supabase Realtime) with safe optimistic concurrency (`revision`), **so that** everyone stays in sync without silently overwriting each other.

---

### Epic 10: Settings Ecosystem — Identity, Ownership, Security, Privacy & Governance (`/settings/*`)
**Goal:** Elevate Settings from a passive utility drawer into the **identity, trust, and commercial-policy control center** of Klozdesk — powering avatars, company branding, security hygiene, NDPR privacy, and live governance across every screen.

> [!NOTE]
> Each story below explicitly separates **Live Today** (implemented in the frontend + API) from **Next Backend Phase** (features requiring dedicated Supabase Storage buckets, MFA tables, or new DB RPCs).

#### Story 10.1 — Personal Identity & Profile Photo Upload (`/settings/account`)
- **As any** workspace member, **I want to** upload my profile photo (avatar), set my job title, territory/branch (e.g., *"Head of Sales · Lagos"*), and WhatsApp/phone number, **so that** my face and identity show up across the sidebar and shared team views — and my forwarded WhatsApp voice notes match my workspace automatically.
- **Live Today:**
  - **Avatar upload & remove:** Client-side square 128×128 WebP/JPEG resizer (validated ≤ 65 KB data URL via `avatarDataUrlSchema`) persisted via `POST /api/account` (`action: "profile"`) into Supabase `user_metadata` and immediately rendered in the sidebar profile (`persona.photo`).
  - **Rich identity fields:** Persisted `name`, `jobTitle`, `branch` (`Lagos`, `Abuja`, etc.), and `phone` (WhatsApp/mobile normalized across `0...`, `2340...`, and `234...` via `normalizeWhatsAppPhone()` to link forwarded WhatsApp Bot notes), plus read-only email & role badge.
  - **Account lifecycle:** Password update (`action: "password"` with weak/reused password checks), current browser session info, `Sign out other sessions` (`action: "signOutOthers"`), and password-verified `Delete account` (`action: "deleteAccount"` + atomic `close_klozdesk_account` RPC).
- **Next Backend Phase:**
  - Migrate avatar storage to a dedicated Supabase Storage `avatars` bucket (`POST /api/account/avatar`, up to 2 MB) and project `avatar_url` onto `workspace_members` so teammates' uploaded photos render in `By rep`, `Money & Team`, and `Review` attributions across all browsers.
- **Acceptance Criteria:**
  - **Given** a user uploads a PNG/JPEG/WebP photo, **When** saved, **Then** it resizes cleanly to 128×128, persists in `user_metadata`, and updates the sidebar avatar; removing it falls back cleanly to default/initials.
  - **Given** a non-image or oversized `avatar` string is sent to `POST /api/account`, **Then** `accountCommandSchema` rejects it with `400`.

#### Story 10.2 — Workspace Identity, Company Logo, Default Currency & Sales Playbook (`/settings/workspace`, `/settings/fields`)
- **As a** Workspace Owner (`owner`), **I want to** upload our company logo, set our default deal currency (`NGN`, `USD`, `GBP`, `EUR`), list our office branches, edit the **Sales Playbook**, and manage **Custom Deal Fields**, **so that** Klozdesk feels like *our* company's commercial OS.
- **Live Today:**
  - **Grouped-rail Settings UI (PR #7):** Desktop grouped left rail + responsive mobile pills with outer-well surface cards, KPI summary tiles, and compact clean chrome (`Cancel` kept only on destructive confirmation panels).
  - **Company identity & branding (`workspace.data.brand`):** Owner-editable company logo upload/remove (rendered in the sidebar workspace switcher `.kd-workspace-avatar`), workspace name (`POST /api/settings`, `action: "save"`), **Default deal currency** (auto-selected on `New deal`), and **Office branches / territories** (`Lagos, Abuja, Port Harcourt`).
  - **Sales Playbook** editor (feeds `Pre-Call Brief` and `Kloza`): full-width single-column scrollable fields with intentional per-field character limits and live counters (`Positioning and ICP`: `1,000`, `Pricing and terms`: `1,500`, `Common objections and replies`: `2,500`, `Brand tone and follow-up style`: `500`).
  - **Custom Deal Fields** (`/settings/fields` — create/archive/restore `text`, `number`, `currency`, `date` fields + industry templates; `owner` and `manager` editable).
- **Next Backend Phase:**
  - **Workspace Ownership Transfer (`POST /api/team`, `action: "transfer_ownership"`):** Password-verified handoff from current `owner` to an existing `manager` for admin continuity.

#### Story 10.3 — Enterprise Security Center (`/settings/account` → Security)
- **As a** Security-Conscious Enterprise Buyer (`owner`, `manager`, `finance`), **I want** strong password protection, session control, and (next phase) 2FA and per-device session revocation, **so that** financial approvals and deal data stay protected even if a field rep's phone is lost or stolen.
- **Live Today:** Password update with leaked-password check, current browser/OS detection, `Sign out other sessions`, and HTTP-only session cookies with CSRF (`rejectCrossSite`) protection.
- **Next Backend Phase:**
  - **TOTP 2FA enrollment & recovery codes** (Supabase Auth MFA) with optional Owner policy: *"Require 2FA for Owner, Manager, and Finance roles."*
  - **Active Sessions & Device Log (`GET`/`DELETE /api/account/sessions`):** List active devices (browser, OS, approximate city, last active timestamp) with 1-click **Revoke device**.
  - **Intake API Key metadata:** Last-used timestamp and channel scope inside Security & Integrations.

#### Story 10.4 — Privacy, Data Sovereignty & NDPR Compliance (`/settings/data`)
- **As a** Workspace Owner or Compliance Lead, **I want** full transparency and control over data retention, personal/workspace exports, voice audio privacy, and workspace record deletion, **so that** we meet Nigerian Data Protection Regulation (NDPR) and enterprise client confidentiality requirements.
- **Live Today:**
  - **Security, NDPR & privacy posture card:** Plain-English disclosure of HTTPS/TLS + encrypted storage, workspace isolation, role-based access, ephemeral voice audio guarantee (raw audio discarded immediately after transcription), and a direct **`View audit log`** jump.
  - **Data controls:** Workspace JSON export (`GET /api/export`, owner-only), personal data export (`GET /api/personal-export`), intake retention policy (`0`, `30`, `90`, `365` days + `action: "cleanup"`), local draft wipe, and password-verified `Delete workspace records` (`action: "deleteRecords"`, requires typing `DELETE`).
- **Next Backend Phase:**
  - **Departed-Rep Anonymization:** Allow scrubbing a departed user's personal login/PII while preserving immutable deal & approval history attributed as `Former member`.

#### Story 10.5 — Commercial Guardrails, Configurable FX Rates & Granular Notifications (`/settings/guardrails`, `/settings/notifications`, `/settings/billing`, `/settings/help`)
- **As a** Workspace Owner (`owner`), **I want** one place to control `signoffAmount` and workspace FX reference rates (`USD`/`GBP`/`EUR` → `NGN`) — and let every user customize granular in-app notification toggles — **so that** Klozdesk adapts to our exact commercial rules.
- **Live Today:**
  - **`/settings/guardrails`:** Owner-editable `signoffAmount` (`₦50,000,000` default), owner-editable **FX reference rates (`policy.fxRates`: `USD`, `GBP`, `EUR` → `NGN`)** enforced identically in client UI and server `checkSave()`/`canDecide()`, plus the updated **Approval Matrix** covering `Attaching or replacing receipts on unverified milestones`, `Verifying customer payments & editing verified receipts`, `ERP accounting exports & outbound payout webhooks`, `Deal closures / Request close / Reopen`, `Scheduled milestones`, and `FX-equivalent high-value amounts`.
  - **`/settings/notifications`:** Persisted personal toggles (`POST /api/account`, `action: "preferences"`) for **Approvals**, **Follow-ups**, **Agent errors**, **Payment milestones**, **Deal closures**, and **Sales-to-Ops handovers** — directly filtering the in-app notification bell while never muting save conflicts.
  - **`/settings/billing`:** Plan management (`free`, `starter`, `growth`), billing cycle, demo invoice download, and subscription status (`GET`/`POST /api/billing`).
  - **`/settings/help`:** Interactive product tour restart and setup wizard relaunch.
- **Next Backend Phase:**
  - Configurable **Risk Thresholds** (`policy.handoverSlaHours`, `policy.stallDaysProposal`, `policy.stallDaysDefault`) and external **Email / WhatsApp digest delivery** for notifications.

---

### Epic 11: Workspace Agents, ERP Accounting & Multi-Channel Integrations (`/agents`, `/integrations`)
**Goal:** Give leadership transparent control over AI automation, verified accounting exports & payout webhooks, and WhatsApp/email intake — with strict server-side role & SSRF guardrails.

#### Story 11.1 — Managing the 4 Workspace Agents (`/agents`)
- **As a** Workspace Owner or Manager, **I want to** inspect, configure instructions for, and pause/resume each of the 4 workspace agents (`intake`, `extract`, `followup`, `outreach`) from `/agents`, **so that** AI only runs where we trust it.
- **Acceptance Criteria:**
  - **Given** `owner` pauses `extract` or `outreach` in workspace settings (`POST /api/settings`), **Then** `checkAgentSave()` on `PUT /api/workspace` **and** `/api/suggest` / `/api/transcribe` / `/api/public/whatsapp-webhook` enforce the pause server-side (no AI proposals, outbound records, or WhatsApp voice transcriptions accepted while paused).
  - **Given** a `rep` user is signed in, **Then** both `Agents` and `Integrations` are hidden from their sidebar; **Given** a `finance` user is signed in, **Then** `Agents` is hidden while `Integrations` stays visible for ERP accounting exports and outbound webhooks.

#### Story 11.2 — Integrations Catalog, WhatsApp Setup Drawer & Intake API Keys (`/integrations`)
- **As a** Workspace Owner or Finance Lead, **I want to** browse all 12 catalog entries (`ERP & Accounting`, `Evidence intake`, `Messaging` including `WhatsApp Bot & Direct Share`, `Email`, `CRM`), inspect server WhatsApp readiness, and generate, copy, or revoke scoped Intake API keys (`POST /api/ingest`), **so that** external intake bridges and WhatsApp workflows connect cleanly.
- **Acceptance Criteria:**
  - **Given** `GET /api/ingest` responds, **Then** it returns `{ owner, events, keys, whatsappBot: { configured, webhookPath, botNumber } }` so `/integrations` reflects whether `WHATSAPP_*` deployment credentials are active.
  - **Given** `owner` creates an intake key, **Then** the raw secret is shown once with a copy button and stored hashed; revoking it immediately returns `401` on `POST /api/public/ingest`.

#### Story 11.3 — One-Click ERP & Accounting Exports (QuickBooks Online, Sage, TallyPrime, SAP)
- **As a** Finance Officer (`finance`), Manager (`manager`), or Owner (`owner`), **I want to** export Finance-verified payment milestones and approved Closed Won deals in native **QuickBooks Online CSV**, **Sage 50 / Evolution Audit Trail CSV**, **TallyPrime XML Voucher**, and **SAP Business One / S/4HANA Balanced Journal CSV** formats, **so that** bookkeepers post revenue and cash receipts without manual re-keying or spreadsheet formula hazards.
- **Acceptance Criteria:**
  - **Given** a user is `finance`, `manager`, or `owner`, **Then** `canExportErp()` enables the 4 `"Export ready"` ERP cards on `/integrations`; `rep` cannot access ERP exports or `/integrations`.
  - **Given** `extractErpRecords()` builds export rows filtered by scope (`all`, `milestones`, `won`) and date window (`all`, `30d`, `90d`), **Then** unverified/scheduled/claimed milestones, non-Won deals, and `sample: true` demo deals are strictly excluded, and binary `receiptData` strings are omitted from exports (retaining metadata flags like reference/verifiedBy).
  - **Given** an export is downloaded (`formatQuickBooksCsv`, `formatSageCsv`, `formatTallyPrimeXml`, or `formatSapJournalCsv`) or copied as JSON, **Then**:
    - **QuickBooks Online CSV** outputs `Sales Receipt` (verified milestone) and `Invoice` (Closed Won) rows with customizable Bank/Revenue account names.
    - **Sage Audit Trail CSV** outputs 10 columns (`SA`/`SI` types, `DD/MM/YYYY` dates, customizable nominal codes `1200`/`4000`, department `0`, tax code `T0`).
    - **TallyPrime XML** outputs a strictly balanced XML 1.0 `ENVELOPE` (`Receipt`/`Sales` vouchers, `YYYYMMDD` dates, negative `ISDEEMEDPOSITIVE=Yes` debit and equal positive `ISDEEMEDPOSITIVE=No` credit), stripped of unsafe XML control characters/lone surrogates via `escapeXml()`.
    - **SAP Journal CSV** outputs paired double-entry lines (`DZ`/`DR` document types, `YYYYMMDD` dates, customizable GL codes `101000`/`120000`/`400000`) balancing to `0.00` per journal entry.
    - All CSV formatters neutralize spreadsheet formula injection (`sanitizeCsvCell()` prefixes leading `=`, `+`, `-`, `@`, tab, CR with `'`).

#### Story 11.4 — HMAC-Signed ERP Outbound Webhook & Live Connectivity Test
- **As a** Finance Officer (`finance`), Manager (`manager`), or Owner (`owner`), **I want to** configure an HMAC-SHA256 signed **ERP Outbound Webhook** (`milestone.verified`, `deal.won`) with SSRF protection and a **Send test webhook** button, **so that** Make, n8n, Zapier, or enterprise ERP middleware syncs verified cash inflows automatically.
- **Acceptance Criteria:**
  - **Given** a `rep` loads `GET /api/workspace` or attempts to modify `erpWebhook`, **Then** `GET /api/workspace` strips `erpWebhook` whenever `!canConfigureErpWebhook(callerRole)` (preventing secret exposure) and `PUT /api/workspace` preserves stored `erpWebhook` while `checkSave()` rejects any explicit change from unauthorized roles.
  - **Given** an authorized user clicks **Generate secret**, **Then** `generateErpWebhookSecret()` preserves unsaved URL, enabled toggle, and event subscription checkbox drafts.
  - **Given** a user saves or tests a webhook URL, **Then** `erpWebhookSchema`, `validateWebhookUrlSync()`, and server `assertPublicWebhookTarget()` enforce public HTTPS targets, blocking private/reserved IPv4 (`127.0.0.0/8`, `10.0.0.0/8`, `169.254.169.254`, etc.), private/reserved/transition IPv6 (`::1`, `fc00::/7`, `fe80::/10`, `64:ff9b::/96`, `2002::/16`, non-canonical mapped IPv4, etc. — allowing only public `2000::/3`), and private DNS resolutions.
  - **Given** a committed `PUT /api/workspace` contains newly verified milestones or newly Closed Won deals matching enabled event toggles, **Then** `dispatchWorkspaceErpWebhooks()` posts up to `5` events/save (`4s` timeout each, `redirect: "error"`) with `X-Klozdesk-Event`, `X-Klozdesk-Delivery`, `X-Klozdesk-Timestamp`, and `X-Klozdesk-Signature-256` (`sha256=<HMAC-SHA256(${timestamp}.${rawBody})>`), without ever failing the underlying workspace save.
  - **Given** an authorized user triggers **Send test webhook** (`POST /api/erp-webhook-test`), **Then** the server selects a matching workspace record (`deal.won` vs `milestone.verified`, falling back to a synthetic sample record) and returns structured delivery telemetry (`ok`, `status`, `deliveredAt`, `event`, `signed`).

---

### Epic 12: Money & Team — Member Inventory, Roles Matrix & Audit Log (`/team`)
**Goal:** Give leadership complete accountability over who owns which deals, who can approve what, and every commercial decision made across the company.

#### Story 12.1 — Team Directory, Departing Member Inventory & Role Matrix (`/team`)
- **As a** Manager or Owner, **I want** three clear tabs on `Money & Team` (`Members`, `Roles & permissions`, `Audit log`), showing each member's live deal count, currency-grouped pipeline value, overdue count, and intake keys, **so that** I can spot bottlenecks or safely offboard any teammate.
- **Acceptance Criteria:**
  - **Given** `owner` clicks remove on a member who still owns live deals, **Then** Klozdesk prompts the Reassign/Handover modal first (`getMemberInventory()`), preventing orphaned deals.
  - **Given** unmatched legacy owner names exist on deals, **Then** they surface clearly for reassignment.
  - **Given** a user opens `Roles & permissions`, **Then** each role (`Owner`, `Manager`, `Finance`, `Rep`) renders as a capped-header card matching the workspace card system, with live member counts and scannable permission checklists.

#### Story 12.2 — Filterable Commercial Audit Log (`/team` → `Audit log`)
- **As a** Workspace Owner, Manager, or Finance Officer, **I want** a filterable `Audit log` (by actor, action type, and date range such as `7d` / `30d` / `all`) covering every approved/rejected proposal, dispute, payment verification, handover, and deal closure/reopen, **so that** nothing can be disputed without proof.
- **Acceptance Criteria:**
  - **Given** any accepted/rejected review, handover, payment claim/verification, or `deal_outcome` closure/reopen occurs, **Then** it appears chronologically in `Audit log` with actor attribution, timestamp, and source quote.
  - **Given** a user views `Audit log` on desktop, **Then** `All people`, `All actions`, and `Export CSV` sit cleanly on a single filter row.

---

### Epic 13: In-App Support & Human Escalation (`/support`, `/support/:threadId`)
**Goal:** Give customers an embedded support channel inside Klozdesk with clean escalation to a human specialist.

#### Story 13.1 — Support Threads, Live Chat & Human Handoff
- **As an** authenticated user, **I want to** open `/support`, view or resume past support threads (`/support/:threadId`), send messages (`POST /api/support/chat`), and escalate to a human with a mandatory reason (`handoffSchema`), **so that** I get fast help without leaving the platform.
- **Acceptance Criteria:**
  - **Given** a user submits a message or handoff request, **Then** payloads are validated via `supportSendSchema` / `handoffSchema` and persisted cleanly per thread UUID.

---

## 4. Backend API & Data Contract Quick-Reference

### Existing API Surface (`src/routes/api/`)
| Endpoint | Method | Purpose | Auth / Role |
|---|---|---|---|
| `/api/signup`, `/api/login`, `/api/logout` | `POST` | Session auth (HTTP-only cookie) | Public / Authed |
| `/api/password-reset`, `/api/password-update` | `POST` | Password recovery & update | Public / Authed |
| `/api/workspace` | `GET`, `PUT` | Load & save workspace JSON (`1 MiB` max) with `revision` concurrency, `checkSave()`, `erpWebhook` secret masking (`!canConfigureErpWebhook`), and post-commit ERP webhook dispatch | Authed member |
| `/api/team` | `GET`, `POST` | List members/invites; `invite_batch`, `accept_inbox`, `decline_inbox`, `remove`, `revoke` | Authed / Owner for writes |
| `/api/settings`, `/api/account`, `/api/billing` | `GET`, `POST` | Workspace/personal settings, profile (including `phone` normalized for WhatsApp matching), demo billing | Authed / Owner for workspace |
| `/api/transcribe` | `POST` | Base64 audio transcription (max `3.2 MB`) | Authed + `extract` enabled |
| `/api/suggest` | `POST` | Quote-grounded AI field extraction (accepts optional `currency`) | Authed + `extract` enabled |
| `/api/kloza` | `POST` | Read-only grounded AI pipeline Q&A | Authed member |
| `/api/ingest`, `/api/public/ingest` | `GET`, `POST` | Intake key management (`GET` also returns `whatsappBot` readiness) & external WhatsApp/email intake | Authed / Intake key |
| `/api/public/whatsapp-webhook` | `GET`, `POST` | Meta WhatsApp Cloud API verification challenge (`nosniff`) & signed webhook ingestion (audio/text → `ingest_events`) | HMAC `X-Hub-Signature-256` (`WHATSAPP_APP_SECRET`) |
| `/api/erp-webhook-test` | `POST` | SSRF-guarded test delivery (`webhook.test`, `milestone.verified`, `deal.won`) with `X-Klozdesk-Signature-256` | `owner`, `finance`, or `manager` |
| `/api/realtime-token` | `GET` | Scoped Supabase Realtime token for live workspace refresh | Authed member |
| `/api/support/chat` | `GET`, `POST` | In-app support threads, live messaging, and human handoff | Authed member |
| `/api/export`, `/api/personal-export` | `GET` | Workspace export (`owner` only) & personal data export | Owner / Authed |

### Deployment Environment Variables (Meta WhatsApp Cloud API Bot)
| Variable | Required | Purpose |
|---|---|---|
| `WHATSAPP_VERIFY_TOKEN` | Required for Bot | Shared secret checked on Meta webhook `GET` subscription challenge |
| `WHATSAPP_APP_SECRET` | Required for Bot | Meta App Secret used for HMAC-SHA256 verification of `X-Hub-Signature-256` on webhook `POST` |
| `WHATSAPP_ACCESS_TOKEN` | Required for voice/ack | Meta Graph API bearer token used to download voice media and send optional rep ack replies |
| `WHATSAPP_BOT_DISPLAY_NUMBER` | Optional | Public bot WhatsApp number returned via `GET /api/ingest` (`whatsappBot.botNumber`) |

### Recommended Next-Phase API Additions (Storage & Auth Upgrades)
| Planned Endpoint | Method | Purpose |
|---|---|---|
| `/api/account/avatar` | `POST`, `DELETE` | Upload (≤ 2 MB PNG/JPEG/WebP → 256×256 WebP in Supabase Storage) or remove user profile photo |
| `/api/settings/logo` | `POST`, `DELETE` | Owner-only workspace company logo upload (≤ 1 MB) |
| `/api/account/sessions` | `GET`, `DELETE` | List active devices/sessions and revoke individual sessions (lost-phone protection) |
| `/api/account/mfa` | `POST`, `DELETE` | Enroll/verify/disable TOTP 2FA via Supabase Auth MFA |
| `/api/workspace/milestones/:id/receipt` | `POST` | Upgrade live inline data-URL receipts (currently capped at `≤ 220 KB` PDF / `320,000` chars inside `workspace.data`) to dedicated Supabase Storage objects for multi-MB PDFs |

### Key `workspaceDeals[]` & `erpWebhook` JSON Fields (Validated in `workspaceDataSchema`)
```json
{
  "id": "uuid",
  "company": "Ogun Steel & Packaging Ltd",
  "hq": "Sagamu, Ogun",
  "sample": false,
  "stage": "Committed",
  "value": 85000000,
  "currency": "NGN",
  "product": "400 kWp Solar-Hybrid EPC",
  "owner": "Chinedu Okafor",
  "closedStatus": "won",
  "closedAt": "2026-12-16T13:00:00Z",
  "closedBy": "Tunde Adebayo",
  "lossReason": "",
  "competitor": "",
  "lossNote": "",
  "contacts": [
    { "id": "ct-1", "name": "Engr. Musa", "role": "Facility Engineer", "phone": "08031234567", "email": "musa@ogunsteel.ng" }
  ],
  "paymentMilestones": [
    {
      "id": "ms-1",
      "label": "50% Mobilization",
      "amount": 42500000,
      "note": "GTBank transfer ref #4821",
      "status": "verified",
      "claimedBy": "Chinedu Okafor",
      "claimedAt": "2026-12-16T09:30:00Z",
      "verifiedBy": "Funke Adeyemi",
      "verifiedAt": "2026-12-16T09:42:00Z",
      "receiptName": "gtbank-transfer-4821.webp",
      "receiptType": "image/webp",
      "receiptData": "data:image/webp;base64,...",
      "receiptUploadedBy": "Chinedu Okafor",
      "receiptUploadedAt": "2026-12-16T09:31:00Z"
    }
  ],
  "opsHandover": {
    "lead": "Engr. Musa Ibrahim",
    "kickoffDate": "2026-12-20",
    "checks": { "scope": true, "contacts": true, "mobilization": true, "siteAccess": false },
    "updatedAt": "2026-12-16T14:00:00Z",
    "updatedBy": "Tunde Adebayo"
  }
}
```

Workspace-level **`erpWebhook`** config (stripped from `GET /api/workspace` when `!canConfigureErpWebhook(role)`):
```json
{
  "enabled": true,
  "url": "https://erp.example.com/webhooks/klozdesk",
  "secret": "kdw_...",
  "events": { "milestoneVerified": true, "dealWon": true },
  "lastDelivery": {
    "at": "2026-12-17T12:00:00Z",
    "event": "milestone.verified",
    "ok": true,
    "status": 200
  }
}
```

> [!TIP]
> **Backend Roadmap Items to Plan Next (Require DB / Storage / Queue Changes):**
> 1. **Supabase Storage Receipts (`receiptUrl` Migration):** Migrate live inline data-URL milestone receipts (`receiptData`, capped at `320,000` chars / `940 KB` client workspace budget) to a scoped Supabase Storage bucket for multi-MB bank PDFs and zero JSON bloat.
> 2. **Dedicated `operations` DB Role, Manager Rep Invites & Ownership Transfer:** Update the Postgres `workspace_members` role `CHECK` constraint and `workspace_invitation_command` RPC in Supabase.
> 3. **Field-Level Merge on `PUT /api/workspace`:** Upgrading whole-blob `revision` locking to merge non-overlapping `workspaceDeals` / `proposals` updates will eliminate 409 conflicts when 10+ teammates edit simultaneously.
> 4. **Supabase Storage Avatars/Logos + TOTP MFA + Per-Device Session Revocation:** Upgrade client-resized data-URL avatars/logos to Supabase Storage buckets (so teammates' avatars project across all browsers) and wire Supabase Auth MFA + device sessions.
> 5. **Durable ERP Webhook Retry Queue & Direct OAuth Connectors:** Add exponential-backoff retry persistence for failed ERP webhook deliveries and direct OAuth API sync for QuickBooks Online, Sage, TallyPrime, and SAP.

---

## 5. Accessibility (WCAG 2.1 AA), Mobile Field Ergonomics & UX Standards

Every screen and new backend-driven state must maintain these baseline standards already built into the frontend:

- **Touch Targets (Fitts's Law & WCAG 2.5.8):** All primary and secondary interactive controls on mobile (`≤ 768px` or coarse pointer) maintain **≥ 44px** height (and `40px+` spaced contact action icons) with bottom toasts lifted above the 5-tab mobile bottom nav (`bottom: calc(82px + env(safe-area-inset-bottom))`).
- **Mobile Readability, Viewport Containment & Input Modes:** All core screens (`Today`, `Deals`, `Capture`, `Review`, `Knowledge`, `Money & Team`, `Settings`) stay contained within narrow phone viewports (`390×844` / `≤ 768px`) with zero horizontal page overflow. Deal Room tabs stay `≥ 12px` (horizontally scrollable on narrow phones); `Today` Pipeline health uses a balanced **2×2 grid** on mobile/tablet; numeric amount inputs use `inputmode="decimal"`; milestone summary tiles wrap cleanly for 9-figure Naira amounts.
- **Native `<dialog>` Modals (`KdConfirmModal` & `KdReceiptModal`):** Destructive actions and receipt previews use styled native `<dialog>.showModal()` components (`closedby="any"` + Safari pointer fallback, accessible `aria-labelledby`, and Blob URL cleanup via `URL.revokeObjectURL()`). Zero browser `window.confirm`, `window.alert`, or `window.prompt` popups exist anywhere in the codebase.
- **PWA Installability & Direct Share (`manifest.webmanifest` + `public/sw.js`):** Configured with `192×192` / `512×512` maskable icons, `/share-target` Android share handler, and `vercel.json` `Service-Worker-Allowed: /`; the root Service Worker strictly bypasses `/api/*` and clears transient Share Target caches right after handoff to Capture.
- **Searchable Dropdowns & Clean Chrome:** `KdSelect` menus with 5+ options automatically render a compact inline live-search box (icon inside the field) above a scrollable options list. The topbar omits the redundant Agents pill button, and screens avoid repetitive instructional/helper copy blocks across Capture, Today, Money & Team, and Settings.
- **Keyboard, Focus & Screen Readers:**
  - Every modal/drawer uses `role="dialog"` (or native `<dialog>`), `aria-modal="true"`, explicit close buttons with `aria-label`, and visible `:focus-visible` rings.
  - Segmented controls and tab lists use `role="tablist"` / `role="tab"` with `aria-pressed` or `aria-selected`.
  - Async status indicators (shimmer bars, offline notices, voice warnings, toasts) use `role="status"` + `aria-live="polite"`; validation and save errors use `role="alert"`.
  - Animations (shimmer bar, Kloza orb, transitions) respect `@media (prefers-reduced-motion: reduce)`.
- **Plain-English Copy Guarantee:** Never expose raw backend enum codes (`COVERAGE_STALE`, `MISSING_APPROVAL`, `SEND_UNKNOWN`, `HANDED_OFF`) in user-facing copy — keep machine codes internal to state logic/API contracts and render human-readable Nigerian B2B language in the UI.
- **Verification Gate:** All frontend changes are edited under `klozdesk/` and `src/` (never `public/app/index.html` directly), built via `npm run build`, and verified with `npx vitest run` (**30/30 test files · 324/324 tests passing**).
