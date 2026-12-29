# Shared layout review

Rule: every screen should clearly separate workspace navigation, page actions and the work itself; workspace identity and save status should appear once, without oversized repetitive sections.

## Coverage
- Desktop navigation: read and exercised. Workspace switch and role sit beneath the brand; role preview remains available in a collapsed disclosure.
- Tablet navigation: read and exercised. Icon rail; workspace switch moves into the header.
- Mobile navigation: read and exercised. Workspace switch remains open while interacting with its dropdown; screen choices close navigation.
- Today: read and exercised. Summary first, compact setup checklist, then work queue and decisions.
- Deals board/list: read and exercised. Shared page heading, layout selector, labelled sample tiles/rows.
- Deal room and email staging: read and exercised. Shared heading, unframed fact/history sections and existing email controls.
- Capture: read and exercised. Same shared chrome; focused form width and consistent heading; no duplicated divider.
- Review and rationale/dispute views: read; Review exercised. Existing review permissions and evidence bindings unchanged.
- Money & Team: read and exercised. Shared heading and aligned member/invitation forms; no duplicate workspace strip.
- Settings approval rules, connections, fields and roles: read and exercised. Consistent full-width heading, summary strip and compact navigation.
- New deal dialog: read and exercised, including creating a real record and reading it after reload.
- Sign-in/signup/recovery: unchanged; read shared auth styling. Workspace chrome applies only after sign-in.
- Save recovery/offline notices: read; remain within content and preserve explicit errors and recovery actions.
- Profile/notification views and menus: read; inherit shared chrome, with existing content and settings unchanged.
- Background jobs, API routes and database functions: not affected; this rule concerns visible layout only. No records, permissions, guardrails or fixtures changed.

Verification uses a temporary test account, not the user's workspace. Regression suite: 88 tests passed.