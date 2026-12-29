# Klozdesk Web (Next.js frontend)

This folder contains the extracted Klozdesk frontend:
- Main Klozdesk SPA source in `klozdesk/` (built to `public/app/` by `klozdesk/build.mjs`)
- Next.js App Router support pages in `app/support/*`
- Next.js API route handlers in `app/api/*` acting as a same-origin BFF adapter to the real backend

## How backend integration works (important)

The browser calls same-origin Next.js routes (`/api/*`) with `credentials: include`.
Next.js route handlers proxy/adapt those calls to the real backend (`API_BASE_URL`, default `http://localhost:3001`) and forward cookies.

This avoids browser CORS issues while preserving backend security:
- The backend still authenticates/authorizes every request (cookie/bearer session supported by backend).
- The adapter is an allowlisted path mapper (not an open proxy).
- State-changing requests should remain protected by backend session/CSRF controls.

## Configure

```env
# Server-side backend target (used by Next.js route handlers)
API_BASE_URL=http://localhost:3001

# Browser API base. Leave empty for same-origin /api/* (recommended).
NEXT_PUBLIC_API_BASE_URL=
```

## Run

```sh
npm install
npm run dev
```

`npm run dev`/`npm run build` rebuilds `public/app/` from `klozdesk/`.

## Endpoint mapping / placeholders

Mapped to real backend (`http://localhost:3001/docs#/`):
- `POST /api/login` -> `/api/auth/login` (+ `/api/auth/me`)
- `POST /api/signup` -> `/api/auth/register` (SPA name is split into first/last; organizationName uses firstName as requested)
- `POST /api/logout` -> `/api/auth/logout`
- `POST /api/password-reset` -> `/api/auth/password-reset`
- `POST /api/password-update` -> `/api/auth/password-update` (forwards session cookies)
- `GET /api/account` (identity) -> `/api/auth/me`
- `POST /api/account` profile -> `PATCH /api/users/{id}` (best effort)
- `GET/POST /api/team` -> `/api/users`, `/api/invitations*` (partial mapping)
- `GET /api/invitations/accept/preview` -> `/api/invitations/accept/preview` (public invitation preview)
- `POST /api/invitations/accept` -> `/api/invitations/accept` (public account creation from an invitation link; forwards the normalized `whatsappNumber` as the user's WhatsApp/phone and auth cookies)
- `POST /api/erp-webhook-test` -> `/api/erp-webhook-test` (authenticated ERP webhook test delivery)
- `GET/POST /api/public/whatsapp-webhook` -> `/api/public/whatsapp-webhook` (public Meta WhatsApp verification/webhook proxy)

Placeholders (backend endpoint not available yet; adapter returns clear 501/placeholder payload):
- `/api/settings` (local adapter settings)
- `/api/billing`, `/api/export`, `/api/personal-export`
- `/api/suggest`, `/api/transcribe`, `/api/kloza`
- `/api/realtime-token`, `/api/ingest*`, `/api/public/ingest`
- `/api/support/*`

Workspace note:
- The original Klozdesk SPA expects `/api/workspace` snapshot persistence, but this backend has no workspace endpoint.
- The adapter stores workspace data locally in `web/.data/` as a dev placeholder (gitignored). Replace with a real backend workspace API when available.

## Notes

- Do not hand-edit `public/app/` (generated).
- If you point the browser directly at `localhost:3001` instead of the same-origin adapter, configure backend CORS/cookies for that origin explicitly.
