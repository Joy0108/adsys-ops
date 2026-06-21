# Adsys Ops — Design & Architecture

**A self-contained operations command center for Adsys MedTech.**
One app for tasks, procurement, inventory, vendor management and finance — connected end to end, with data entered directly in-app. Replaces the spreadsheet stack (Task Board, rack inventory, Zoho-aligned procurement, cashflow).

Status: **MVP + Finance/Vendor expansion built and running.** Last updated: 2026-06-22.

> Practical run/setup guide: [README.md](README.md).

---

## 0. What changed from the original plan

This started as a Slack + AI-driven concept. During the build the direction was deliberately changed to a **fully self-contained product**:

- **Removed:** Slack integration, the external AI/LLM extraction engine, and the standalone Approvals module.
- **Why:** simpler, zero external dependencies/keys, fully free, and the team operates directly in the app. Purchase-request approval lives inside Procurement.
- **Added later:** installment **payments**, a **Finance / cashflow** dashboard, a dedicated **Vendor Management** module, CSV export, and editable/filterable everything.

Slack/AI can return as an *optional* future layer (see Roadmap) without changing the core.

---

## 1. Principles

1. **Self-contained & free.** Runs on free tiers (Vercel + Supabase) and locally with **zero accounts** (embedded PGlite). No Slack, no paid AI.
2. **Connected, not islands.** A purchase request becomes an order; delivering an order updates inventory; paying an order updates finance and vendor balances. The same data powers every view.
3. **Easy, not Jira.** Default views mirror the team's spreadsheets (grouped task board, plain tables) with filters/sort/CSV. Advanced complexity is hidden until needed.
4. **Accurate money.** Payments are recorded as **dated installments** (pick a date, add the amount) — never a typed running total — so monthly, department-wise expense reports are legitimate.

---

## 2. Architecture

```
                         ┌──────────────────────────────────────────┐
                         │            NEXT.JS 15 APP (Vercel)         │
                         │                                            │
   Browser  ───────────► │  Server Components (pages) ─┐              │
   (dark/light, ⌘K)      │  Server Actions (mutations) ─┼─► Domain    │
                         │  Route handlers (/api/...)  ─┘   layer     │
                         │        │  Recharts / TanStack Query         │
                         └────────┼───────────────────────────────────┘
                                  │ Drizzle ORM
                                  ▼
                    ┌─────────────────────────────┐
                    │  Postgres                    │
                    │  • local: embedded PGlite     │  (no account; stored in OS
                    │  • cloud: Supabase            │   temp dir, outside OneDrive)
                    └─────────────────────────────┘
```

- **One app, no separate backend.** Next.js Server Components read through a typed **domain layer** (`lib/domain/*`); mutations are **Server Actions** that call the same domain functions. A single `/api/attachments/[id]` route serves uploaded files.
- **Dual DB driver** (`lib/db`): embedded **PGlite** locally (file-backed, kept in the OS temp dir so a sync client can't corrupt it; one connection per process via a `globalThis` singleton), **Supabase Postgres** in production — same Drizzle schema.
- **Auth abstraction** (`lib/auth`): dev mode = a user-switcher (act as any role); production = Supabase (Google/Slack login). App-level **RBAC** + can be backed by Postgres RLS.

### Stack
Next.js 15 · TypeScript · Tailwind + shadcn-style UI · Drizzle ORM · PGlite/Supabase · Recharts · TanStack Query · Zod. Free hosting: Vercel + Supabase.

---

## 3. Data model (core tables)

```
departments        id, name, color
users              id, name, email, role, department_id
work_items         id, type, title, notes, owner_id, department_id, priority,
                   status, due_date, source            (tasks; mirrors the Task Board)
work_item_assignees work_item_id, user_id              (multiple assignees per task)

vendors            id, name, contact, phone, email, city, payment_terms, lead_time_days,
                   status, onboarded_on, certifications, rating
items_master       id, sku, name, category, unit, std_price, preferred_vendor_id

purchase_requests  id, item_text, qty, unit, purpose, department_id, requested_by_id,
                   urgency, status                     (Requested→In review→Approved→Ordered)
purchase_orders    id, po_id(optional), vendor_id, department_id, po_date, exp_delivery,
                   delivered_on, status, payment_terms, applied_to_inventory   (ORDER HEADER)
order_items        id, order_id, inventory_item_id?, item_name, qty, unit, unit_cost,
                   new_category, new_location, new_sku  (LINE ITEMS — one order, many items)
order_payments     id, order_id, paid_on, amount, note (DATED INSTALLMENTS; sum = paid)

inventory_items    id, sku, name, category, department_id, location, unit, pack_size,
                   base_stock, on_hand, reorder_level, expiry_date
stock_movements    id, inventory_item_id, moved_at, qty_taken, remaining, source
inventory_alerts   id, inventory_item_id, type, severity, message, status

attachments        id, entity_type, entity_id, file_name, mime_type, data_url
cash_entries       id, entry_date, amount, kind, note  (funds; net balance = funds − paid)
audit_log          id, actor_id, action, entity_type, entity_id, before, after
```

Computed (not stored stale): task `delayDays`; expiry tiers (RED <90d / AMBER <1y); order `total` (Σ qty·unit_cost), `paid` (Σ payments), `remaining`; net balance.

---

## 4. Modules

- **Dashboard** — stat cards (open/delayed tasks, pending requests, active orders, low stock, total spend, **total paid**, **pending payments**), charts (tasks by department, spend by vendor, inventory by category), computed insights, recent orders, link to Finance.
- **Tasks** — grouped-by-department list + Kanban; **create many tasks at once**, **multiple assignees**, inline status, due/delay; client search/filter; CSV export.
- **Procurement** — **Requests** (status pipeline + file attachments) and **Orders**. Orders: one row per PO with **items clubbed inside**, editable (header always; line items while not yet delivered), inline status, **dated installment payments** (paid/remaining + history), department attribution, filter/sort, CSV. Marking **Delivered** adds existing items' stock and **creates new inventory items** (reverses on un-deliver).
- **Inventory** — items with category **and department** filters, sort, edit/create (with department + rack), withdrawals, low-stock & expiry alerts; CSV export.
- **Vendors** — filterable/sortable list; per-vendor stats (orders, delivered, pending, ordered value, paid, **outstanding owed**); detail view with orders (delivered vs ordered-not-delivered), **lead-time trend** (order→delivery gap), **attachments** (quotations/negotiations), onboarding & certifications; CSV export. A "We owe" panel aggregates outstanding across vendors.
- **Finance** — **add funds → live net balance** (funds − paid); **month picker** showing that month's expenses **by department**, computed from the **actual installments paid** that month (not order totals); cashflow & department charts; funds ledger; CSV export.
- **Insights** — operational risks computed in plain code: overdue tasks, low/at-reorder stock, requests awaiting review, orders overdue for delivery, expiring stock. No AI.
- **Settings** — environment status (DB + auth), **department add/edit**, team & roles.

---

## 5. Connected flows

- **Procure → stock:** Request → Order (line items existing or new) → **Delivered** ⇒ inventory updated automatically; new items become selectable for future orders.
- **Pay → report:** add a dated installment to an order ⇒ order paid/remaining, procurement pending-payments, the **Finance month + department** totals, and the **vendor's outstanding** all update from that one payment (verified end-to-end).
- **Everything → dashboard/insights:** all views recompute from the same live data.

---

## 6. Permission model (RBAC)

Roles: **admin, manager, procurement, inventory, finance, member**. Capabilities are `resource:action` grants over resources `tasks, procurement, inventory, vendors, finance, dashboard, insights, settings`. Examples: finance manages Finance and views Vendors; procurement manages Procurement + Vendors; inventory manages Inventory; members create requests/tasks. Nav items and action buttons are gated by capability; first user = admin. Enforced at the app layer (and can use Supabase RLS in production).

---

## 7. What's built vs roadmap

**Built:** all eight modules above, dual DB driver, dev auth + RBAC, attachments, CSV export, audit log, seeded from the real spreadsheets (kept local).

**Phase 2:** real Supabase Auth (Google/Slack login) wired in; scheduled jobs (expiry sweep, stock-out forecast, payment reminders, monthly finance export); budget vs actuals; Timeline/Calendar task views; richer vendor scorecards.

**Phase 3:** Zoho Books/Projects two-way sync; multi-org; optional re-introduction of a Slack capture + AI extraction layer as an *add-on* feeding the same domain layer; mobile polish.

---

## 8. Deployment

```
Vercel (free)              Supabase (free)
- Next.js app + API        - Postgres + (optional) RLS
- Server Actions           - Auth (Google/Slack) when AUTH_MODE=supabase
GitHub → Vercel auto-deploy on push.
Env vars (Vercel): DATABASE_URL, APP_DB_MODE=cloud, AUTH_MODE, Supabase keys.
```

Local dev needs nothing external: PGlite + dev auth. See [README.md](README.md) for commands. Free at the team's scale; the only cloud pieces (Supabase, Vercel) sit comfortably within free tiers.
