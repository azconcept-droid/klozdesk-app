# Account, privacy and investor billing QA — 2 December 2026

## Delivered
- Billing & plans within Settings: persisted owner-only billing contact, free-demo default, illustrative Starter/Growth USD monthly/annual plans, subscription preview/confirmation, sample-card add/remove, cancellation and downloadable clearly marked JSON demo invoices.
- Demo subscription state is separate from customer records. No real checkout, charges, renewals, provider credentials or paid entitlements; prices and plan features are illustrative and require final definition before launch.
- Usage displays real saved records: members including owner, non-sample deals, unique saved AI proposal sources and retained intake items. Not invented monthly request totals.
- Personal export: profile, preferences, own memberships and server-attributed review decisions in accessible workspaces. Does not infer capture/outbound authors or expose credentials or unrelated customer notes.
- Current-browser/device classification and last account sign-in, not fabricated device inventory.
- Permanent personal account closure: exact confirmation, current password, explicit owned-workspace consent, teammate guard, revision check, atomic closure/record deletion and privileged identity removal. Shared workspaces and their review evidence remain.
- Closed-account marker blocks app access immediately and database triggers prevent recreation/joining through stale sessions. Identity-cleanup failures remain closed and retryable.
- AI privacy wording explains actual processing/pausing and does not promise unsupported zero retention or training exclusions.

## Verified
- All 130 tests passed, including 13 new account/privacy/subscription tests.
- Authenticated desktop (1339×991) and phone (390×844): billing contact save/read-back after reload; sample card; annual Growth subscription; invoice download with USD 790 and `kind:demo`; cancellation with invoice history retained.
- Personal and workspace export files downloaded through the UI and checked for intended scope.
- Incorrect deletion password rejected; exact confirmation and owned-workspace consent required. Successful permanent account deletion executed via phone UI; final screen signed out and workspace read returned 401.
- Shared rep can read owner billing but cannot cancel it; account closure blocked while teammates exist. Member closure deletes only own workspace and leaves owner's shared workspace accessible.
- Anonymous billing/export rejected; malformed deletion rejected; stale billing save returns 409.
- Mobile confirmation fits viewport; no horizontal overflow. Dialog supports keyboard focus containment, Escape and return focus.
- No runtime errors in successful interaction runs; latest harness build OK.
- Browser scripts initially required correcting legacy icon-influenced accessible names, onboarding timing and duplicate password selectors. Screenshots verified Settings selection/breadcrumb correction and phone dialogs.
- Both temporary QA accounts closed; user workspace untouched.

## Deliberately not represented as working
- Payments remain OFF by user choice. Live subscription renewals, real receipts/refunds, card management and entitlements wait on provider setup and final plans/prices.
- Ownership transfer, confirmed login-email changes, complete device-session history and vendor-held-data deletion are not introduced.
- Email/reminder delivery and provider execution still need external registrations/sending setup as already recorded in the roadmap.
