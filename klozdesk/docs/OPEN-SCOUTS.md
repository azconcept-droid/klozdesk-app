# Open Scouts presentation system

The uploaded Open Scouts source supplies Firecrawl's neutral palette, SuisseIntl font files, compact 4/6/8px radii, 14px/20px UI typography, 24px/32px app titles, and layered primary button shadows. The accent is mapped to Klozdesk branding rather than Firecrawl orange. The page canvas remains white.

## Sources and order

`scouts/tokens.css` defines primitives and semantic roles; `scouts.css` maps existing feature classes to them; `scouts/states.css` supplies final interaction states. Supplied font files are hosted through asset pointers in `scouts/fonts/`. `build.mjs` applies presentation-only normalization to static inline styles and builds `public/app/`; dynamic bindings are not removed. Legacy Calmy files are retained only as historical source and are not loaded.

## Coverage

- Auth: sign-in, signup, recovery, password update, form and error states.
- Shell: sidebar, active navigation, profile and role menus, topbar, search results, workspace selector, mobile navigation, attribution, loader.
- Today: setup checklist, metrics, queues, recent decisions, reminders, empty states.
- Deals: board, tiles, selected view controls, approved facts, deal room, timelines, revisions, staged email, recipient and copy states.
- Capture: fields, custom fields, evidence, inbound cards, consent, AI suggestions, validation, offline drafts and pinned mobile actions.
- Review: proposals, conflicts, risk badges, rationale drawer, acceptance/rejection/dispute controls and disabled approvals.
- Money & Team: member rows, role selectors, invitation forms, status and errors.
- Settings: tabs, field templates, archival controls, guardrails, connections and data controls.
- Shared states: hover, press, focus, selection, disabled, busy, invalid, warning, success, empty, offline, menus, dialogs and reduced motion.

No external application's routes, integrations, tracking, agents or business logic are imported.