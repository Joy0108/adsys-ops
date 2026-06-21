# Adsys Ops

A **self-contained** operations command center for **Adsys MedTech** — tasks, procurement, inventory, vendor management and finance, all connected end to end. Replaces the old spreadsheet stack (Task Board, rack inventory, Zoho-aligned procurement, cashflow) with one easy app where data is entered directly in-app.

> No Slack and no external AI/API are required — everything runs in-app.
> Design & architecture notes: [PLAN.md](PLAN.md).

## Stack (all free-tier)

- **Next.js 15** (App Router) + **TypeScript** + **Tailwind** + shadcn-style UI, dark/light, ⌘K palette
- **Drizzle ORM** on **Postgres** — local dev uses embedded **PGlite** (no account/Docker), production uses **Supabase**
- Charts via **Recharts**, data via **TanStack Query**
- Deploys on **Vercel** (free) + **Supabase** (free)

## Modules

| Module | What it does |
|---|---|
| **Dashboard** | Executive overview: open/delayed tasks, active orders, low stock, total spend, **total paid & pending payments**, computed risk insights |
| **Tasks** | Grouped-by-department board + Kanban; **multiple tasks at once**, **multiple assignees**, status, due/delay; CSV export |
| **Procurement** | **Requests** (with file attachments) → **Orders**. Orders are editable, one row per PO with items **clubbed** inside, **dated installment payments** (paid / remaining), and **Delivered auto-syncs Inventory** |
| **Inventory** | Rack stock, reorder levels, expiry tiers; **filter by category & department**, sort, edit/create items, log withdrawals; CSV export |
| **Vendors** | Vendor management: per-vendor delivered vs pending orders, **outstanding owed**, attachments (quotations/negotiations), onboarding & certifications, **lead-time trend** |
| **Finance** | Cashflow: add **funds → live net balance**, **month picker** showing expenses **by department** from the **actual installments paid** that month, charts; CSV export |
| **Insights** | Operational risks computed in plain code (overdue tasks, low stock, requests awaiting review, stalled orders, expiring stock) — no AI |
| **Settings** | Environment status, **department add/edit**, team & roles |

### How it connects
Post a requirement → **Request** → create an **Order** (line items from inventory or new) → mark **Delivered** (inventory updates itself) → record **payments** as dated installments → **Finance** (month + department) and **Vendor outstanding** update from those same payments. One connected loop.

## Run it locally (zero accounts needed)

```bash
npm install            # once
npm run setup          # create the schema in the local embedded DB
npm run db:seed        # load sample data (synthetic; your real data stays local)
npm run dev            # http://localhost:3000
```

Open http://localhost:3000 → it lands on the Dashboard. Use the **user switcher** (top-right) to try every role. The local database is stored **outside the project folder** (in the OS temp dir) so a cloud-sync client (OneDrive/Dropbox) can't lock or corrupt it.

### Scripts
| Script | What |
|---|---|
| `npm run setup` | apply migrations (local PGlite, or cloud when `APP_DB_MODE=cloud`) |
| `npm run db:seed` | (re)seed sample data |
| `npm run db:generate` | regenerate SQL migrations after a schema change |
| `python scripts/extract_seed.py` | re-extract `lib/db/seed-data.json` from the real spreadsheets (kept local, gitignored) |

## Going live (free) — the only things needed from you

Everything below is optional; the app fully works without it. Copy `.env.example` to `.env.local` and fill in when ready.

1. **Database → Supabase** (free): create a project, put the connection string in `DATABASE_URL`, set `APP_DB_MODE=cloud`, then run `npm run setup && npm run db:seed`.
2. **Auth → Google/Slack login**: set `AUTH_MODE=supabase` plus the Supabase URL/keys (otherwise the built-in dev user-switcher is used).
3. **Deploy**: push to GitHub → import into Vercel (free) → set the same env vars there.

Current integration status is always visible in-app under **Settings → Environment**.

## Project layout

```
app/
  (app)/            dashboard, tasks, procurement, inventory, vendors, finance, insights, settings
  api/attachments/  serves uploaded files (data-url store)
components/
  ui/               shadcn-style primitives
  shared/           badges, stat cards, page header, empty state, CSV export button
  shell/            sidebar, topbar, command palette
  <module>/         per-feature components
lib/
  db/               drizzle schema, dual driver (PGlite/Supabase), setup, seed, pglite-dir
  domain/           business logic: work-items, procurement, inventory, vendors, finance,
                    departments, attachments, insights, dashboard, lookups, audit
  auth/             session, RBAC, dev user switcher
  csv.ts            CSV builder
scripts/            extract_seed.py
Old_unorganised _data/   the original spreadsheets (reference only, gitignored)
```

## Notes
- **Auth (dev):** the user-switcher lets you act as any seeded teammate to test the permission model (admin/manager/procurement/inventory/finance/member).
- **Money:** stored as exact numerics; the Finance month view sums the **installments actually paid** that month (not order totals), so monthly/department expense reports stay accurate.
- **Attachments:** stored in-app as data URLs and served at `/api/attachments/<id>` — no external storage.
