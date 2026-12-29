# Klozdesk interface inventory

Completed 30 November 2026 for Sprint 1, M02. This inventory covers all screen branches and creation dialogs found in `src/app.js` and `src/template.html`. Dispositions follow the current pilot plan.

## Evidence and coverage

Captured 33 configurations at 1440×900 and 390×900, producing 66 viewport screenshots in [interface-baselines](interface-baselines/). Filenames use `<configuration>-<width>.png`. Render checks found buttons on every configuration and no page-level horizontal overflow. Internal scrolling remains present. Screens were rendered using the template's existing preview properties, allowing nested screens to be captured independently. Prior navigation/hover checks cover normal entry through the main navigation. These captures establish visual baselines, not end-to-end persistence or accessibility certification.

Visually inspected representative deal-detail, mobile review and mobile creation screenshots. Source inspection accounts for the remaining states and their behavior. Mobile profile/search overlays require the appropriate navigation context to become visible, so their standalone pinned captures show the underlying page. The mobile-nav capture records the drawer context.

## Screen disposition

| Template screen/configuration | Klozdesk destination | Decision and required work |
|---|---|---|
| signin, signup, forgot | Workspace access | Adapt forms, wire authentication, validation, recovery and truthful submission states |
| dashboard | Today | Adapt cards and activity layouts for waiting reviews, due actions, changed evidence and stale quotes |
| pipeline | Deals board | Keep board structure, adapt stages/ownership and real records |
| pipeline-list | Deals list | Keep table/filter structure, implement sorting, search and empty results |
| pipeline-forecast | Later reporting | Defer forecasting logic, retain chart/table patterns |
| deal | Deal workspace | Adapt summary, proposal diff, timeline and next action. Add source links, quote versions and separate payment state |
| contacts | Deal people | Adapt directory and person selection, persist permissions and ownership |
| companies | Accounts | Adapt directory and account selection, remove automatic enrichment assumptions |
| record | Person/account detail | Adapt facts and linked deal panels. Verify company selection behavior separately when implementing account records |
| sequences, builder | Later outreach | Defer business functionality. Reuse step/accordion layout where suitable |
| roster | Internal processing status | Defer named-agent management. Reuse status cards for capture processing where useful |
| queue | Review | Adapt queue/detail layout and decisions to source-backed field review, conflicts and exact approval |
| log | Activity/audit | Adapt filterable list to real actors, events and outcomes |
| reports | Pilot metrics | Adapt charts/cards to review time, usage, correction rates and costs |
| settings | Money & Team policies | Adapt policy controls to approved field rules and high-impact human review |
| settings-sources | Money & Team connections | Adapt cards to actual connection state, scopes, revocation and coverage |
| settings-roles | Money & Team access | Adapt permission matrix to rep, manager, finance and owner |
| profile | Personal settings | Keep form layout, implement saved preferences and avatar flow |
| notifsettings | Notifications | Keep toggles, implement saved preferences and delivery behavior |
| menu-profile | Shared shell | Keep account menu, verify keyboard return and mobile placement |
| menu-search | Shared shell | Adapt search overlay to tenant-scoped results and no-results state |
| menu-notif | Today/Review | Adapt dropdown to real waiting work and read/dismiss behavior |
| menu-add | Shared shell | Adapt actions to capture, deal, person, company and quote |
| create-deal | Deals | Adapt fields to NGN/currency, date, ownership and validation |
| create-contact | People | Adapt fields and validation, replace sequence enrolment |
| create-company | Accounts | Adapt fields and validation, replace enrichment promises |
| create-sequence, create-agent | Later functionality | Defer, retain form/dialog pattern |
| create-import | Team data import | Adapt upload, mapping, preview, duplicate handling, errors and actual results |
| mobile-nav | Shared shell | Keep drawer pattern, adapt destinations and focus behavior |

## Reusable components

| Component family | Current source | Implementation disposition |
|---|---|---|
| Brand tokens and interaction styles | brand.json, interactions.css | Keep shared palette, semantic states and motion settings |
| Splash and loading overlay | loader.css, loader.js | Keep, bind future loading to actual operations and recovery |
| Navigation, breadcrumb, search, profile and notification menus | template.html shell, app.js navDef/menu state | Extract shared shell, retain responsive layout |
| Buttons, chips, segmented controls and badges | template.html, app.js seg/tone | Extract reusable components with explicit selected/disabled/busy states |
| Cards, tables, board columns and chart panels | template.html screen branches | Reuse layout, bind to real data and permission checks |
| Forms, selects, text areas and creation dialog | app.js create definitions | Extract field/dialog components with labels, validation and focus management |
| Review queue, proposal diff and decision buttons | queue/deal branches | Reuse structure, add evidence viewer and explicit per-field decision state |
| Toasts and activity rows | app.js flash and timeline mappings | Reuse presentation, emit success only after operation completion |
| Avatar, currency/date presentation | app.js fixtures and money | Adapt to Nigerian pilot data, explicit currency and locale |

## Missing screens and states by product area

| Area | Screens to build or extend | Required states |
|---|---|---|
| Today | Review/due-action inbox, stale quote alerts, changed evidence | First use, no work, overdue, unavailable, permission-limited |
| Deals | Evidence tab, quote history, payment summary, next-action editor | Empty deal, saving/error, concurrent edit, stale version, inaccessible record |
| Capture | Input chooser, record/upload/text debrief, source detail, processing history | Consent required, microphone denied, recording/paused, queued/offline, uploading/progress, retry, processing, ready, failed, cancelled |
| Review | Source playback/transcript span, field-by-field diff, conflict resolution, approved-message preview | Reported/confirmed/inferred/conflicting/unknown, accept/edit/reject/leave unknown, no pending items, stale approval, source withdrawn, changed deal |
| Money & Team | Catalog/quote editor and versions, receipt evidence, finance allocation, members/invitations, export/delete/offboarding | Expired quote, unverified receipt, pending verification, partial/reversed payment, revoked connection, expired invite, access denied, export running/failed |

For every new operation, include initial, loading, empty, success, validation failure, service failure and retry behavior where applicable. Capture and provider operations also need interruption/reconciliation states. Current fixture-driven actions largely update local state or show toasts.

## Findings to address during adaptation

1. The mobile new-deal dialog reaches beyond the initial viewport. Give the body an explicit scroll area and keep submission actions reachable with the keyboard open.
2. Mobile Review places substantial dashboard content above the queue and evidence. Prioritise the selected proposal and its next action.
3. Desktop detail pages repeat attribution in multiple shell locations. Consolidate presentation after confirming the required attribution placement.
4. Several secondary hero panels retain brown gradients and legacy agent language. Apply the darker purple treatment consistently during screen adaptation.
5. Navigation labels and breadcrumbs differ, including Today/Dashboard and Deals/Pipeline. Use consistent Klozdesk naming.
6. Review exposes confidence-based batch approval, timeout policies and single-key approval shortcuts. Replace these with the pilot's per-field review and exact-action approval behavior.
7. Fixture content includes USD, foreign accounts, connected-provider claims and certification wording. Replace with labelled pilot samples and supported product claims.
8. Capture, evidence playback, quotes and finance have no complete screen implementations. They are explicit build work in the module plan.

## First workflow scope

Use a synthetic Nigerian high-ticket deal, consistent with the handbook examples. The first increment accepts a manual debrief or selected text, records source/consent metadata, and shows a reviewable set of proposed fields. Each proposal links to the original text, supports accept/edit/reject/unknown, and updates the deal timeline only after review. Follow with audio capture/transcription and outbound approval once those dependencies are ready.

Acceptance requires a complete path from Capture to Review to Deal, a visible evidence link for each accepted high-impact field, preserved uncertainty, usable mobile actions, and explicit failure states. Persistence and tenant permissions enter with the Sprint 2 foundation. Any earlier interactive demonstration must display its preview status.

## Ordered next actions

1. Adapt the navigation to Today, Deals, Capture, Review and Money & Team, with a complete route/component map and consistent breadcrumbs.
2. Extract the shared shell, field controls, dialog and review-diff components from the template, preserving the captured layout baselines.
3. Design and implement the first Capture → Review → Deal interface with synthetic evidence, including mobile and error/empty states.
4. Define the workspace, source, claim, review decision and deal-revision schema plus permissions and state transitions.
5. Finish Sprint 1 engineering setup through CI, staging, architecture/provider decisions and the evaluation baseline. Confirm pilot workflow and consent requirements with product discovery.
6. Begin Sprint 2 identity, tenancy and persisted deal/contact records, then connect the first workflow to those services.

Actions 1–3 are the immediate interface sequence. Actions 4–5 can progress alongside them. Detailed sizing depends on the actual delivery team.
