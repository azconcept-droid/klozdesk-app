# Settings QA — 2 December 2026

## Implemented
- Six grouped sections: Account, Workspace, Agents & approvals, Notifications, Data & privacy, Help.
- Real profile/password updates and other-session sign-out, with current-password verification and leaked-password protection preserved.
- Separately revisioned owner settings, industry editing, configurable fields and sign-off explanations.
- Intake management relocated into Integrations; old profile/notification destinations redirect into Settings.
- Personal in-app notification preferences; save conflicts always remain visible. No fake email/Slack notifications.
- Intake/extraction/outreach pauses enforced server-side and by database triggers; follow-up insights can be hidden without deleting Today tasks or history.
- Full saved workspace export including intake copies but no secrets, manual handled-intake cleanup, local draft cleanup, and explicit owner/password-confirmed record deletion.

## Verification
- 117 Vitest tests passed, including 15 settings safety/preference tests.
- Authenticated browser checks at 1339×991 and 390×844: all six sections, profile save/read-back, workspace identity/industry save/read-back, agent pauses, notification persistence after reload, real export download, retention cleanup, draft cleanup, setup/tour restart.
- Security checks: signed-out export denied; shared rep can read/export but cannot alter owner settings or delete records; stale settings return conflict; invalid retention/name and non-JSON writes rejected.
- Intake pause rejects external evidence; resume accepts it; cleanup preserves unhandled evidence.
- Wrong current password rejected; password change succeeds through UI; sign-out-others succeeds without ending current session.
- Destructive action stays disabled without exact DELETE and password; incorrect password deletes nothing; successful deletion removes records and revokes keys while preserving industry, account and workspace configuration.
- Existing live Capture/Review proposal approved and read back; muted alerts do not remove pending Review work. Keyboard Escape returns dropdown focus. Cancelled navigation preserves settings edits.
- No browser runtime errors in successful runs; latest harness build OK.

## Limitations stated in the UI
- Email/CRM provider execution still requires registrations and connections; approval/copy is not delivery.
- Retention is explicit cleanup, not scheduled automatic deletion. Approved source/history remain until explicit full record deletion.
- Other-session sign-out revokes refresh sessions; existing access tokens can remain valid until expiry. Only current browser status is shown, not a fabricated device inventory.
- Billing and account-wide deletion are not introduced; deletion targets workspace records and preserves the account/team.
- Initial browser runs needed selector/timing corrections; navigation, feedback, selected-state and notification-bypass issues found during QA were corrected.