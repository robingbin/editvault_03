# EditVault CRM — Product Requirements

## Original Problem Statement
Create a pixel-perfect replica of the EditVault web app (a Video Editing Workflow Management CRM). Frontend replicates a dark teal/purple design across Dashboard, Client Management, Portal, and Video Review workflow. The application must run against a production-ready FastAPI + MongoDB backend (no mock data, no hardcoded dates).

## Key User Personas
- **Admin** — Runs the studio. Full access to clients, videos, expenses, bills, invoices, backups, account settings, and Danger Zone.
- **Client** — Studio's customer. Logs into a personal Portal to review videos (Approve / Correction / Reject), track posted dates, view expenses and invoices.

## Core Features (Implemented)
- JWT-based auth (admin + client roles). No demo accounts, only manually created ones.
- Admin: Dashboard, Clients CRUD (with per-client credentials), Video Reviews, Expenses, Bills/Invoices, Account Settings, Backups (JSON/CSV).
- Client: Portal home with For-Review / Approved / Expenses / Invoices tabs, correction workflow, posted-date locking.
- File uploads for review iterations (multipart -> `/api/uploads`, served from `/uploads/`).
- Correction notes threading (both roles can add via `POST /api/videos/{id}/corrections`).
- Company logo, per-client logo, invoice numbering, generated invoice pages.
- Danger Zone: **Clear all data** (POST `/api/maintenance/clear_all`, requires phrase confirmation).

## Architecture
- **Backend:** FastAPI + Motor (async MongoDB), JWT (HS256), bcrypt via passlib, single-file `/app/backend/server.py` (~1060 lines).
- **Frontend:** React 19 + Tailwind + Shadcn UI + Axios. `/app/frontend/src/lib/store.js` acts as a light API-backed cache with mutable arrays + `useStoreVersion()` for reactivity.
- **DB:** Local MongoDB in sandbox. Deployment target = MongoDB Atlas (user's `.env`).

## Key Endpoints
- `POST /api/login`, `GET /api/me`
- `GET/POST/PUT/DELETE /api/clients`, `/api/clients/{id}/move`
- `GET/POST/PUT/DELETE /api/videos` + `POST /api/videos/{id}/corrections`
- `GET/POST/PUT/DELETE /api/expenses`
- `GET/POST/PUT/DELETE /api/bills`
- `GET/POST/PUT/DELETE /api/admins`
- `GET/POST /api/categories`
- `GET/PUT /api/settings/company`
- `POST /api/uploads`
- `POST /api/maintenance/clear_all`

## Data Models
- `users`: `{id, username, password_hash, password_version, role, full_name}`
- `clients`: `{id, name, username, password_hash, password_version, phone, email, monthlyFee, active, logo_url, order}`
- `videos`: `{id, client_id, name, category, duration, version, editor_status, client_status, posted_date, amount, year, month, corrections[], file_url, file_name, client_locked}`
- `expenses`: `{id, client_id, date, description, amount, status, year, month}`
- `bills`: `{id, client_id, invoice_no, year, month, subtotal, discount, tax, total_amount, status, generated_at}`
- `settings`: `{type:'company', ...}`
- `activity`: `{who, what, target, note, at}`

## Changelog
- **2026-07-04 (later)** — Add Item dialog reset + category CRUD:
  - **Bug 1**: VideoDialog form now resets to defaults every time the dialog opens (`useEffect` on `open` + `buildDefault` callback). Previously state persisted across openings.
  - **Bug 2**: Save now uses `apiCreateVideo`/`apiUpdateVideo` (was local mutation). Persistence across browser reloads verified.
  - **Enhancement**: Admin can now DELETE categories inline via a red trash button next to the Category selector (with confirm dialog). Last remaining category is protected. Backend `DELETE /api/categories?name=<url-encoded>` accepts a query param so names containing `/` (e.g. "Short Video / Reel") work.
  - Testing agent iter_4: backend 5/6 pass (minor slash-name bug — now fixed post-report); frontend 100% pass on all requested flows.

- **2026-07-04** — Bug/enhancement bundle (8 items, 40/40 backend + 6/6 UI checks passed via testing agent iter_3):
  - **#1 Delete Bill button** in admin Billing tab (with confirm dialog, red trash icon, data-testid `bill-delete-{id}`).
  - **#2 Client deletion cascades** to bills + expenses + videos (backend `delete_client` + local store cleanup).
  - **#3 Bill delete reflects on dashboard** (money row recomputes automatically via `useStoreVersion` reactivity).
  - **#4 Dashboard label rename**: "Billed This Month" → **Billed Last Month**, "Paid This Month" → **Paid Last Month** (uses previous month bills; rolls year in Jan).
  - **#5 Custom video categories persist** via `apiAddCategory` (POST /api/categories, survives reload).
  - **#6 Auto-refresh (headline fix)**: New `useLiveRefresh` hook — 15s poll + focus/visibility refetch. `refetchLive` now pulls clients + videos + expenses + bills + activity. `useStoreVersion` React hook wired into Dashboard, Clients, ClientDetail, ClientHome so their memos auto-recompute on any store update. Verified cross-context propagation in ~15s admin↔client without manual refresh.
  - **#7 "Awaiting Client" card removed** from admin dashboard.
  - **#8 Client logo everywhere**: Clients page cards, ClientDetail header (with fallback initial chip), Dashboard "Pending Work" rows, portal header, invoice (all already had it or now added).

- **2026-07-03 (Phase 2)** — Invoice workflow + Mobile UX:
  - **Invoice statuses** expanded to Draft → **Generated** → **Sent To Client** → **Viewed** → **Paid**. Backend endpoints `POST /api/bills/{id}/send` and `POST /api/bills/{id}/view` added. Client's `/api/bills/{id}/view` is idempotent, forbidden across clients (403), and never regresses status.
  - **Admin Billing tab**: New "Send to Client" / "Resend" button per bill (auto-labels based on `sent_at`).
  - **Client Portal Invoices tab**: Filters to only show Sent / Viewed / Paid bills (Draft & Generated hidden). Sent date column added. Auto-marks a bill Viewed the first time a client opens its invoice page.
  - **Notifications**: Backend `_log_activity` now accepts `target_type` + `target_id`. NotificationsBell items are clickable and route to the invoice/video. Unread badge tracks per-notification read state; Mark All Read + Clear.
  - **Mobile UX**: Sticky mobile header with hamburger + EditVault logo/name + notifications bell + profile initial. Slide-in mobile drawer with nav + user card + red Log out button. Bottom nav (Dashboard, Clients/Preview, Profile) with active-state highlighting.
  - **Logout**: Confirmation dialog on both mobile drawer and Profile page. Confirm signs out and redirects to /login. Desktop logout in sidebar still unchanged.
  - **Profile page** (`/profile`): shared across roles. Shows avatar, role, quick links to Account Settings (admin), and Log out button.
  - **Dashboard cards**: Larger touch targets on mobile (rounded-2xl + slightly bigger icon wraps) while keeping desktop identical.
  - **Regression**: 24/24 existing backend tests still pass; new `test_phase2_bills.py` adds 13/13 tests all green.

- **2026-07-03** — Phase 1 of v3.1 enhancement request:
  - **Object storage migration**: uploads now go through Emergent object storage (self-hosted NAS fallback preserved).
  - **#1 + #5**: Admin's Expenses tab rebuilt as two-section layout — auto video items + manual additional expenses (Travel / Courier / Voice Over / Stock Footage / Miscellaneous / Other). Generate Bill button removed from Expenses tab (belongs on Billing tab). BillingTab auto-sum now includes manual expenses. Invoice.jsx line items now include manual expenses as extra rows.
  - **#4 Client Portal**: "Earned" → **Spend**, "Total Earned" → **Total Spend** (client-facing only; admin dashboards unchanged).
  - **#6 Access tab**: Improved password-eye UX with `mousedown` prevent-default (was working but confusing when password field was blank); added WhatsApp Number + Country Code + Enable-WhatsApp toggle; E.164 storage on save (e.g. `+919876543210`). Backend Client model extended with `whatsapp_number`, `country_code`, `whatsapp_enabled`.
  - **#7 Notifications**: Full rewrite — unread badge tracks per-notification read state (localStorage), Mark All Read + Clear (UI-only; activity log preserved on backend).
  - **#13 Status badges**: Added Draft / Sent / Viewed / Unpaid / Work In Progress / Completed for Phase 2 workflow.
  - **#18 Admin sidebar rename**: "Client Portal" → **Client Page** everywhere in the admin UI (Sidebar, Dashboard button, ClientPortal + ClientPortalDetail pages).

- **2026-07-02 (later)** — Finance flow rework:
  - **Billing eligibility**: A video becomes "earned" the moment its `client_status === 'Approved'` (or `Posted`).
  - **Auto-fill invoice subtotal**: BillingTab now proposes the sum of Approved+Posted video amounts for the month as the invoice subtotal (still editable).
  - **Bill CRUD via API**: `generate` / `markPaid` in `ClientDetail.BillingTab` now call `apiUpsertBill` / `apiUpdateBill` (previously mutated locally).
  - **Dashboard KPIs**: replaced the old 5-card row with a 3-card workflow row (Pending Work / Awaiting Client / Active Clients) + a 4-card money row (Earned This Month / Billed This Month / Paid This Month / Revenue YTD).
  - **Client Portal header**: `MiniStat`s now show *Billed / Paid / Outstanding* for the selected month sourced from `bills` (not from the `expenses` collection).
  - **Deletion behaviour** (unchanged, matches user expectation): deleting a video removes it from Earned; deleting a bill removes it from Billed/Paid/Outstanding. Bills containing a deleted video are NOT auto-recomputed — regenerate the bill.

- **2026-07-02** — Handoff bug-fix pass:
  - Fixed Client Portal blank screen (ClientHome.jsx referenced undefined `videos/expenses/bills`).
  - Rewired all local-mutation flows to use API helpers: `AccountSettings.MyCredentials`, `AdminsTab`, `PromoteClient`, `CompanyTab`, `ClientLogosTab`, and `ClientDetail.AccessTab`.
  - Rendered the `ClearAllDataPanel` (Danger Zone) inside Account Settings > Backup tab.
  - Client-portal video actions (Approve/Correction/Reject/Posted-date) now use direct API calls instead of local mutation.
  - Backend regression: 24/24 pytest cases passing (see `/app/backend/tests/backend_test.py`).
- **Previous** — Migrated from `mock.js` (localStorage) to full MongoDB + FastAPI. JWT auth implemented. All 36 backend endpoints tested green pre-migration.

## Prioritized Backlog

### P1 — Deployment Prep
- User needs to swap `MONGO_URL` in `/app/backend/.env` to their Atlas string on their Synology NAS. Atlas TLS is blocked in the Emergent sandbox, so local Mongo is used here.

### P2 — Code Health (optional refactor)
- Split `server.py` (~1060 LOC) into routers (`routes/auth.py`, `routes/clients.py`, etc.) + Pydantic models module.
- Add `data-testid` attributes to New Client modal inputs and Access-tab Save button for cleaner E2E tests.
- Log Danger Zone activity BEFORE wiping the `activity` collection.

### P3 — Future / Nice-to-have
- Two-factor auth for admin login.
- Password-reset flow (currently the "Forgot Password?" link is a placeholder).
- Bulk-import clients from CSV.
- Email invoices directly from the app (would need Resend or similar integration).

## Test Credentials
See `/app/memory/test_credentials.md`.

## Known Limitations
- Atlas connection unavailable in sandbox (TLS handshake blocked). Only local Mongo works in this environment.
- No test suite for the frontend beyond visual verification via the testing agent.
