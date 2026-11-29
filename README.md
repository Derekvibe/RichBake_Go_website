# RichBake Admin — operations portal

Web portal for the RichBake administrator. It works alongside the **RichBake Go** mobile app and
reads and writes the same data through the RichBake API (`backend/`). It has no database of its own.

## What it does

| Area          | Capabilities                                                                                                                                                                                                                                                           |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard     | Today's revenue, orders, cancellations and active reps; 7-day revenue; top reps and products today; stock alerts; recent cancellations. Refreshes every minute.                                                                                                        |
| Sales reps    | List, search, filter by status and area, export. Create (temporary password shown once), edit, reset password, deactivate/reactivate, delete (only reps with no records). Rep page: sales by period, stock held, orders, customers, receipt books, best selling times. |
| Orders        | All orders with search, status, rep and date filters, CSV export. Order page with items, rep note, printable receipt and admin cancellation. Cancellations tab.                                                                                                        |
| Customers     | Read-only (reps create and own customers). Search, filter by rep, sort, export; customer page with order history and usual buying time.                                                                                                                                |
| Products      | Catalogue with pictures; create, edit, stop/resume selling.                                                                                                                                                                                                            |
| Inventory     | Warehouse levels, low stock (warehouse and reps), full movement history with filters and export; restock, issue, return and adjust (several products at once).                                                                                                         |
| Receipt books | Assign paper number ranges to reps, track usage, void.                                                                                                                                                                                                                 |
| Reports       | Any period or custom range, grouping, area filter; revenue trend, revenue by product, rep leaderboard (revenue/orders/units), best customers; CSV export.                                                                                                              |
| Activity      | Latest stock movements and cancellations with who did them.                                                                                                                                                                                                            |
| Notifications | The admin inbox (shared with the app), mark read, alert preferences.                                                                                                                                                                                                   |

## How it connects

```text
Browser ──► Next.js server (this app) ──► RichBake API /api/v1 ──► MongoDB
            /api/session/*  sign in, refresh, sign out, change password
            /api/rb/*       allow-listed proxy to the API
```

- Sign-in uses the RichBake admin phone number and password. Only the `admin` role can use the portal.
- RichBake tokens are kept in **HttpOnly, SameSite=Strict cookies**; page scripts never see them.
- Mutations require the site's own `Origin` and an `X-RB-Client` header (CSRF protection).
- The proxy only forwards the routes the portal uses; `/internal/jobs/*` and other routes are refused.
- The API enforces every permission and business rule. The portal adds none of its own.
- The admin can be signed in on the app and the portal at the same time. Signing out of one does
  not sign out the other; changing the password signs out every other device.
- The API has no push channel for browsers, so live figures are **polled** (every 60 s for the
  dashboard, unread count and stock alerts) and lists refresh on focus or with the header refresh button.

## Setup

Requirements: Node.js 20+, a running RichBake API (see the root `README.md`).

```bash
cp .env.example .env.local   # set RICHBAKE_API_URL
npm install
npm run dev                  # http://localhost:3000
```

| Variable                | Description                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| `RICHBAKE_API_URL`      | RichBake API base URL including `/api/v1`. Server-only.                                                      |
| `SESSION_COOKIE_SECURE` | Defaults to `true` in production. Set `false` only to test a production build over plain `http://localhost`. |

## Scripts

| Command                           | Purpose                   |
| --------------------------------- | ------------------------- |
| `npm run dev`                     | Development server        |
| `npm run build` / `npm start`     | Production build / server |
| `npm run typecheck`               | TypeScript                |
| `npm run lint`                    | ESLint                    |
| `npm run format` / `format:check` | Prettier                  |

Husky runs lint-staged on commit and format, lint and typecheck before push.

## Deployment

Deploy as a Node.js server (for example Vercel or any host that runs `next start`); it needs its
server routes, so a static export will not work. Set `RICHBAKE_API_URL` in the host's environment.
Serve it over HTTPS. The RichBake API does not need `CORS_ORIGIN` for the portal, because the
browser only talks to the portal's own origin.

All portal traffic reaches the API from the portal server, so the API's per-IP limits (5 sign-in
attempts and 1500 requests per 15 minutes) are shared by everyone using the portal. That is ample
for one administrator.

## Troubleshooting a deployment

Open `https://<your-portal>/api/health`. It reports whether `RICHBAKE_API_URL` is valid and whether
the API answers from the portal's server (no secrets are shown).

| Message on the login page                                    | Cause and fix                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "The portal is not set up correctly: RICHBAKE_API_URL …"     | The variable is missing or malformed. In Vercel → Settings → Environment Variables, the **name** is `RICHBAKE_API_URL` and the **value** is only the URL, e.g. `https://richbakegobackend.pxxlspace.cv/api/v1`. Enable it for **Production**, then **Redeploy** — saved variables only apply to new deployments. |
| "The RichBake server could not be reached" / "took too long" | The portal server could not connect to the API. Check `/api/health` and the Vercel function logs (lines start with `[richbake-admin]` and include the network error).                                                                                                                                            |
| "Too many sign-in attempts … try again in m:ss"              | The API's limit of 5 sign-in attempts per 15 minutes was reached. The form unlocks when the countdown ends.                                                                                                                                                                                                      |

## Project structure

```text
app/(portal)/*        pages behind sign-in (dashboard, reps, orders, …)
app/login, app/change-password
app/api/session/*     sign-in, refresh, sign-out, password change (server only)
app/api/rb/[...path]  API proxy (server only)
proxy.ts              page guard (redirects to /login without a session)
components/ui         shadcn/Radix primitives
components/common     page header, panels, tables states, pagination, fields, dialogs
components/*          feature components (reps, orders, inventory, reports, …)
lib/api               fetch client (refresh handling) and React Query hooks — all API paths live here
lib/server            cookie and backend helpers (server only)
lib/format.ts         naira (kobo) and Africa/Lagos date formatting
```
