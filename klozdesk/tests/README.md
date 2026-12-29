# Sharing end-to-end check

Run `python3 klozdesk/tests/sharing.e2e.py` against the running app on port 8080 with Python Playwright installed.

The test creates three disposable accounts with random passwords and synthetic `@example.com` emails. It creates a sample test deal, verifies invitation acceptance, cross-account capture/review readback, automatic refresh, membership restrictions, draft preservation, conflict detection and removal. It leaves those test accounts and workspaces in the database; no credentials are printed or saved. Screenshots go to `/tmp/browser/sharing`, with invitation codes hidden.

Database advisor warnings for the authenticated security-definer membership, save and invitation functions are intentional: each verifies `auth.uid()` and membership or ownership, fixes its search path, and denies anonymous execution. The review-save function additionally locks the workspace row, compares revisions, validates records and preserves server-attributed history.
Browser e2e scripts (`*.e2e.py`) sign up disposable accounts through the API, so turn on email auto-confirm only while running them, then switch it off and delete the test accounts.
