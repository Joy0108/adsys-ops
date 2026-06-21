# Adsys Ops — Product & Build Plan
**AI-powered operations command center for Adsys MedTech**
_Replaces the spreadsheet stack (Task Board, Inventory, Procurement, Cashflow) with one easy, self-updating system driven by Slack + manual entry._

Status: **Planning only — no code yet.** Date: 2026-06-21.

---

## 0. Guiding principles (read first)

1. **Free first.** Every component below sits on a real free tier (Vercel, Supabase, Slack, Gemini). Projected cost at your team size (~15 users): **₹0/month**. Paid upgrades are optional and called out explicitly.
2. **Easy, not Jira.** Default view is a simple grouped task list (exactly like your current Task Board) + a Kanban toggle. Advanced views (Gantt, Scrum, Timeline) are **Phase 2+** and hidden until asked for. We do not show 11 work-item types on day one.
3. **Slack is the input, the app is the source of truth.** Anything Slack can create, a human can also create/edit with a 2-click form. AI never silently finalizes — it **proposes**, a human **confirms** (one tap in Slack or the app). This keeps trust high while killing data entry.
4. **Mirror what you already do.** Your spreadsheets already encode the right model (owners, reorder flags, expiry tiers, Zoho PO IDs, SKU scheme). We digitize that model rather than invent a new one.

---

## 1. Recommended stack (and where I deviate from the brief)

| Layer | Brief asked for | **Recommendation (free)** | Why |
|---|---|---|---|
| Frontend | React/Next.js/TS/Tailwind/shadcn | ✅ **Next.js 14 (App Router) + TypeScript + Tailwind + shadcn/ui** | Exactly as asked. |
| Backend | NestJS (separate service) | ⚠️ **Next.js Route Handlers (one app)** | A separate NestJS server needs paid hosting and doubles ops. A single Next.js app on Vercel free covers API + UI + Slack webhooks. NestJS stays an option if we outgrow it. |
| Database | PostgreSQL | ✅ **Supabase Postgres (free)** | Managed Postgres, 500MB free, plenty for years at your volume. |
| ORM | — | **Drizzle ORM** | Type-safe, lightweight, SQL-first (easy to reason about). Prisma is the alt. |
| Auth | RBAC + SSO + Google + Slack | ✅ **Supabase Auth** (Google + Slack OIDC) + app-level RBAC | Free, built-in Google/Slack login. |
| Realtime | WebSockets | ✅ **Supabase Realtime** | Free websockets, no server to run. |
| AI layer | LLM extraction + RAG | **Google Gemini API (free tier, `gemini-2.0-flash`)** behind a provider interface | Best genuinely-free LLM tier today. Swappable to Claude/Groq/Ollama via one config. |
| Slack | Events API | ✅ **Slack Bolt for JS** (Events API + interactive buttons) | Free Slack app. |
| Background jobs | — | **Supabase `pg_cron` + Vercel Cron** | Free scheduled jobs for SLA escalation, expiry checks, forecasting, daily digests. |
| Charts | Executive viz | **Tremor + Recharts** | Free, dashboard-grade React charts. |
| Data fetching | — | **TanStack Query** | Caching + realtime-friendly. |
| Hosting | Production architecture | **Vercel (free) + Supabase (free)** | Zero-cost production. |

**The one honest caveat about "free":** the AI layer is the only place "free" has limits. Gemini's free tier is rate-limited (generous for ~15 people posting daily updates, but not infinite). If you ever exceed it, the fix is a few dollars/month or running a local model (Ollama) on an office machine. Everything else is free at your scale indefinitely.

---

## 2. Product Requirements (PRD) — condensed

### 2.1 Problem
Operational truth lives in scattered spreadsheets + Slack messages. Updating them is manual, stale, and nobody has a single live view of tasks, stock, procurement, and cash.

### 2.2 Goal
A self-updating command center where Slack chatter becomes structured tasks / purchase requests / inventory alerts / approvals automatically, with a clean dashboard for management — and full manual control as a fallback.

### 2.3 Personas (your actual team)
- **CEO / Founder** — executive dashboard, risks, cash, no clutter.
- **Ops Head (Hardik)** — tasks across departments, SLAs, escalations.
- **Procurement (new hire + Shubham/Sonel)** — requests → POs → delivery → Zoho.
- **Lab / Inventory (Abhishek, Ishta, Tejendra)** — stock withdrawals, reorders, expiry.
- **Finance (Jyotish)** — spend vs budget, payment tracker, cashflow.
- **R&D / Engineers (Manish S., Shubham)** — their own task lists, daily updates.

### 2.4 Core capabilities (MVP scope in **bold**)
- **Task management** (grouped list + Kanban, owners, priority, status, due, auto-computed delay).
- **Daily updates** captured from Slack → tasks/blockers/status (with human confirm).
- **Procurement** requests → approval → PO → delivery tracking (Zoho-aligned fields).
- **Inventory** stock-on-hand, reorder flags, expiry tiers, low-stock alerts.
- **Executive dashboard** widgets.
- AI insights (risks, delays, bottlenecks, shortages) — basic in MVP, deeper in Phase 2.
- Finance/cashflow view — Phase 2 (read-only import first).

### 2.5 Non-goals (v1)
Gantt/Scrum/Timeline views, full RAG search, multi-org/multi-tenant, mobile app, automated PO submission to Zoho (we link/export first, automate later).

---

## 3. System architecture

```
                ┌──────────────────────────────────────────────┐
                │                  SLACK WORKSPACE              │
                │  #daily-updates  #purchase-request-report     │
                │  #inventory-alerts  #po-approvals             │
                └───────────────┬──────────────────────────────┘
                                │ Events API (message posted)
                                │ + Interactive buttons (Confirm/Edit/Reject)
                                ▼
        ┌───────────────────────────────────────────────────────────┐
        │             NEXT.JS APP  (Vercel, free)                    │
        │                                                            │
        │  /api/slack/events    ← Slack webhook (Bolt)               │
        │  /api/slack/actions   ← button clicks                      │
        │  /api/cron/*          ← scheduled jobs                     │
        │  /api/* (REST)        ← app CRUD                           │
        │                                                            │
        │  ┌──────────────┐   ┌────────────────────────────────┐    │
        │  │ Web UI (RSC) │   │   AI Operations Engine         │    │
        │  │ Dashboard    │   │   - classify message → intent  │    │
        │  │ Tasks/Kanban │   │   - extract structured fields  │    │
        │  │ Procurement  │   │   - draft record (task/PR/...)  │    │
        │  │ Inventory    │   │   - confidence + summary       │    │
        │  └──────────────┘   └───────────────┬────────────────┘    │
        └─────────────────────────────────────┼─────────────────────┘
                         │ Drizzle ORM         │ provider interface
                         ▼                     ▼
        ┌──────────────────────────┐   ┌──────────────────────────┐
        │  SUPABASE (free)         │   │  LLM PROVIDER            │
        │  Postgres (data)         │   │  Gemini 2.0 Flash (free) │
        │  Auth (Google/Slack)     │   │  ⇄ swap: Claude/Groq/    │
        │  Realtime (live UI)      │   │     Ollama (local)       │
        │  Storage (quotes/POs)    │   └──────────────────────────┘
        │  pg_cron (jobs)          │
        └──────────────────────────┘
```

**Inbound flow (the magic):** Slack message → `/api/slack/events` → AI Engine classifies + extracts → writes a **DRAFT** record + posts a Slack reply with **[Confirm] [Edit] [Reject]** buttons → human taps Confirm → record goes live → dashboard updates in realtime.

---

## 4. Database schema (core tables — Drizzle/Postgres)

Only the essential MVP tables shown. Naming mirrors your spreadsheets.

```
users            id, name, email, slack_user_id, role, department, avatar_url
departments      id, name                      -- ISO/QMS, JCDC, Procurement, Finance, Ops, R&D, Lab

work_items       id, type(enum), title, description, owner_id, department_id,
                 priority(low/med/high), status(todo/in_progress/waiting/delayed/done),
                 due_date, delay_days(computed), notes, parent_id(nullable),
                 source(manual/slack), source_ref, created_by, created_at, updated_at
-- type enum (MVP): task. (Phase2 adds: epic, project, story, subtask, bug, compliance)

daily_updates    id, user_id, slack_ts, raw_text, summary,
                 extracted_json, status(pending/confirmed), created_at
-- links out to work_items it created/updated

-- PROCUREMENT (Zoho-aligned, from Procurement_Adsys.xlsx)
vendors          id, name, contact_person, phone, email, city,
                 default_payment_terms, lead_time_days, notes
items_master     id, sku, name, category, unit, std_price, preferred_vendor_id, specs
purchase_requests id, item_id(nullable), item_text, qty, unit, purpose, department_id,
                 requested_by, urgency, status(requested/approved/rejected/ordered),
                 source(manual/slack), source_ref, created_at
purchase_orders  id, zoho_po_id, pr_id, vendor_id, po_date, unit_cost, total_value,
                 payment_terms, poc_id, lead_time_days, exp_delivery,
                 status(draft/approved/ordered/delivered/closed), delivered_on
approvals        id, entity_type, entity_id, approver_id, status(pending/approved/rejected),
                 sla_due, decided_at, note

-- INVENTORY (from Combined_Inventory_Abhishek.xlsx)
inventory_items  id, sku, name, location(rack/shelf), unit, pack_size,
                 base_stock, on_hand, reorder_level, expiry_date, category
stock_movements  id, inventory_item_id, date, qty_taken, remaining, taken_by,
                 reorder_flag, notes, source(manual/slack)
inventory_alerts id, inventory_item_id, type(low_stock/expiry/stockout_risk),
                 severity, days_to_stockout, message, status(open/resolved), created_at

-- AI / audit
ai_events        id, slack_ts, channel, raw_text, intent, confidence,
                 draft_json, target_table, target_id, status(draft/confirmed/rejected),
                 model_used, created_at
audit_log        id, actor_id, action, entity_type, entity_id, before, after, at
```

Expiry tiers (your RED<90d / AMBER<1yr) and `delay_days` are **computed** in views/queries, not stored stale.

---

## 5. API architecture (Next.js Route Handlers — REST)

```
Auth:        handled by Supabase (Google/Slack OIDC) + middleware RBAC guard
Tasks:       GET/POST /api/work-items   GET/PATCH/DELETE /api/work-items/:id
             GET /api/work-items?group=department  (the grouped board)
Daily:       POST /api/daily-updates   POST /api/daily-updates/:id/confirm
Procurement: /api/purchase-requests  /api/purchase-orders  /api/vendors  /api/items
Inventory:   /api/inventory  /api/inventory/:id/withdraw  /api/inventory/alerts
Approvals:   /api/approvals  /api/approvals/:id/decide
Dashboard:   GET /api/dashboard/summary   (aggregated widgets)
AI:          internal /api/ai/extract (server-only)
Slack:       POST /api/slack/events   POST /api/slack/actions
Cron:        POST /api/cron/sla   /api/cron/expiry   /api/cron/forecast   /api/cron/digest
```
All mutating routes write to `audit_log`. Realtime pushed via Supabase channels per table.

---

## 6. Slack integration architecture

**Slack app (free) config:**
- Bot scopes: `channels:history`, `chat:write`, `commands`, `users:read`, `reactions:write`.
- Event subscriptions: `message.channels` on the 4 ops channels.
- Interactivity: ON (for Confirm/Edit/Reject buttons).
- Slash command: `/ops` (manual create from Slack, e.g. `/ops task ...`).

**Channel → intent mapping (deterministic first, AI second):**
| Channel | Default intent | AI extracts |
|---|---|---|
| `#daily-updates` | daily_update | completed tasks, blockers, pending actions, status changes |
| `#purchase-request-report` | purchase_request | item, qty, unit, vendor, urgency, purpose, department |
| `#inventory-alerts` | inventory_signal | item, days-of-stock, reorder need |
| `#po-approvals` | approval | PO id, approver, amount, SLA |

**Commit flow (auto-commit high-confidence — locked decision):**
- **Confidence ≥ threshold:** record is written live immediately; AI posts an FYI card _"✅ Logged Purchase Request: 500 CBC cartridges, High, Lab. [Undo] [Edit]"_. One-tap reversible.
- **Confidence < threshold / ambiguous:** AI posts _"Detected Purchase Request… [Confirm] [Edit] [Reject]"_ and waits for a human.
- Threshold starts conservative, loosens as accuracy proves out. Every auto-commit and reversal is in `audit_log`.

---

## 7. AI workflow architecture

```
message ─► 1. CHANNEL ROUTER (rule-based intent prior)
        ─► 2. CLASSIFY  (LLM: is this actionable? which intent? confidence)
        ─► 3. EXTRACT   (LLM with JSON schema per intent → structured fields)
        ─► 4. RESOLVE   (match item↔items_master, person↔users, vendor↔vendors)
        ─► 5. SCORE     (confidence; write ai_events row)
        ─► 6a. AUTO-COMMIT  (conf ≥ threshold → write live + FYI card [Undo][Edit])
        ─► 6b. PROPOSE      (conf < threshold → Confirm/Edit/Reject card, wait)
        ─► 7. AUDIT     (every commit/undo logged + realtime push)
```
- **Structured extraction** uses JSON-schema-constrained prompts (one schema per intent) so output is always parseable.
- **Provider interface** (`lib/ai/provider.ts`) wraps Gemini now; Claude/Groq/Ollama are drop-in.
- **Scheduled AI** (cron): nightly executive summary, risk/delay detection over `work_items`, stock-out forecast from `stock_movements` trend, procurement bottleneck detection (PRs stuck in approval > SLA).
- **RAG / semantic search**: Phase 3 (pgvector on Supabase) — search "everything about coverslips" across tasks/PRs/inventory.

---

## 8. UI wireframes (low-fi) & page hierarchy

**Navigation (left sidebar, collapsible):**
`Dashboard · Tasks · Procurement · Inventory · Approvals · Insights · Settings`

```
DASHBOARD
┌───────────────────────────────────────────────────────────┐
│ Good morning, Hardik          [light/dark]   🔔  ⌘K  avatar│
├──────────┬──────────┬──────────┬──────────┬────────────────┤
│ Open 38  │ Delayed 5│ POs 6    │ Low stock│ Risks 3        │  ← stat cards
├──────────┴──────────┴──────────┴──────────┴────────────────┤
│ ┌─ Tasks by department ─┐  ┌─ Spend by dept ──┐            │
│ │  (bar)                │  │  (donut)         │            │
│ └───────────────────────┘  └──────────────────┘            │
│ ┌─ AI Insights ───────────────────────────────────────────┐│
│ │ ⚠ 5 tasks overdue (Test kit room cleanup +13d)          ││
│ │ ⚠ Coverslips stock-out in ~6 days                       ││
│ │ ⚠ PO-104 approval pending 3d (SLA breached)             ││
│ └─────────────────────────────────────────────────────────┘│
└───────────────────────────────────────────────────────────┘

TASKS  (default = grouped list, exactly like your Task Board; toggle ▸ Kanban)
┌───────────────────────────────────────────────────────────┐
│ [List ▾] [Kanban]   Group: Department ▾   + New Task       │
│ ▾ ISO / QMS (46)                                           │
│   ☐ Prepare ISO documents      Aadi    Med  To Do          │
│   ◑ Spec sheet review          Shubham Med  In Progress 4/8│
│ ▾ JCDC Prep (14)                                           │
│   ⧗ Coverslips arriving        Abhishek Med Waiting  +6d   │
│ ▾ Procurement (2) ...                                      │
└───────────────────────────────────────────────────────────┘

PROCUREMENT
┌───────────────────────────────────────────────────────────┐
│ Requests | Orders | Vendors | Items     + New Request      │
│ Req → Review → Approval → PO → Delivery → Closed (pipeline) │
│ table: Item | Qty | Vendor | Urgency | Status | PO | ETA    │
└───────────────────────────────────────────────────────────┘

INVENTORY
┌───────────────────────────────────────────────────────────┐
│ Items | Movements | Alerts        + Log withdrawal         │
│ Item | Location | On hand | Reorder | Expiry(🔴/🟠) | Days  │
│ Tri Sodium Citrate | Rack1 | 1 | ⚠ | 2030 🟢 | ok          │
└───────────────────────────────────────────────────────────┘
```
Design system: shadcn/ui tokens, dark+light, subtle glass on cards, Framer-Motion micro-animations, ⌘K command palette, realtime row highlights on update.

---

## 9. User journeys

1. **Daily update (zero data entry):** Abhishek posts in `#daily-updates` → AI extracts 3 completed tasks + 1 blocker → posts confirm card → he taps ✅ → tasks update, dashboard refreshes, his completion metric ticks up.
2. **Purchase request:** Someone posts "need 500 CBC cartridges next week" → AI drafts PR (qty 500, urgency High, dept Lab) → procurement gets approval task → approve → PO drafted with Zoho fields → delivery tracked → on delivery, inventory auto-increments.
3. **Inventory reorder:** Withdrawal logged (Slack or app) → on-hand crosses reorder level → alert created + procurement notified → becomes a purchase request in one click.
4. **Manual fallback:** No Slack? Click **+ New Task / Request / Withdrawal**, fill a short form, done. Same data, same dashboard.
5. **Executive:** CEO opens Dashboard → sees risks/delays/cash at a glance → clicks a risk → drills into the task.

---

## 10. Permission model (RBAC)

| Role | Tasks | Procurement | Inventory | Approvals | Dashboard | Settings |
|---|---|---|---|---|---|---|
| **Admin** | all | all | all | all | all | all |
| **Manager/Ops** | all | create/edit | view | approve | all | – |
| **Procurement** | own | full | view+receive | – | proc+inv | – |
| **Lab/Inventory** | own | request | full | – | inv | – |
| **Finance** | view | view+budget | view | approve(finance) | finance | – |
| **Member** | own + assigned | request | log withdrawals | – | own | – |

Enforced at API middleware + Supabase Row-Level Security. SSO via Google/Slack; first user = Admin; admin assigns roles + departments.

---

## 11. Development roadmap

**Phase 0 — Foundations (Week 1)**
Repo, Next.js+TS+Tailwind+shadcn, Supabase project, auth (Google/Slack), schema migrations, seed from your spreadsheets, RBAC skeleton, layout + nav + theme.

**Phase 1 — MVP (Weeks 2–4)** ← _the deliverable that replaces your sheets_
- Tasks: grouped list + Kanban + manual CRUD, delay auto-calc, seeded with your real Task Board.
- Procurement: requests/POs/vendors/items, manual CRUD, Zoho-aligned fields, pipeline view.
- Inventory: items/movements/alerts, withdrawal form, reorder + expiry tiers, seeded.
- Dashboard: core stat cards + 2 charts + basic AI insight list.
- Slack: `#daily-updates` + `#purchase-request-report` ingestion with Confirm/Edit/Reject.
- AI: classify + extract for those 2 channels (Gemini free).

**Phase 2 — Intelligence & depth (Weeks 5–8)**
Inventory + PO-approval Slack channels; cron jobs (SLA escalation, expiry sweep, stock-out forecast, nightly exec summary); finance/cashflow import + budget vs spend; more work-item types (epic/project/compliance); Timeline + Calendar views; vendor performance + spend analytics; email/Slack digests.

**Phase 3 — Scale (Weeks 9–12+)**
RAG semantic search (pgvector); auto-confirm for high-confidence extractions; Zoho Books two-way sync (PO push); Gantt/Scrum; advanced forecasting; mobile-responsive polish; audit/reporting exports; optional multi-org.

---

## 12. MVP plan (the 3-week target, explicit)

**In:** manual + Slack-driven Tasks, Procurement, Inventory; dashboard; 2 Slack channels; Gemini extraction with human confirm; seeded with your real data; Google/Slack login; RBAC.
**Out (deferred):** finance module, cron automations, advanced views, RAG, Zoho push, auto-confirm.
**Definition of done:** your team stops touching the Task Board / Procurement / Inventory spreadsheets for daily work.

---

## 13. Folder structure (proposed)

```
adsys-ops/
├─ app/
│  ├─ (auth)/login/
│  ├─ (app)/dashboard/  tasks/  procurement/  inventory/  approvals/  insights/  settings/
│  └─ api/
│     ├─ work-items/  purchase-requests/  purchase-orders/  vendors/ items/
│     ├─ inventory/  approvals/  daily-updates/  dashboard/
│     ├─ slack/{events,actions}/   ai/extract/   cron/{sla,expiry,forecast,digest}/
├─ components/  (ui/ from shadcn, charts/, boards/, forms/)
├─ lib/
│  ├─ db/ (drizzle schema, migrations, seed)
│  ├─ ai/ (provider.ts, prompts/, schemas/, extract.ts)
│  ├─ slack/ (client.ts, router.ts, cards.ts)
│  ├─ auth/ (rbac.ts, middleware)
│  └─ utils/
├─ scripts/ (import-spreadsheets.ts)
├─ drizzle/  (generated migrations)
├─ public/
├─ .env.local
└─ package.json
```

---

## 14. Claude Code prompts (build order — for later)

1. "Scaffold Next.js 14 + TS + Tailwind + shadcn/ui with dark/light theme, sidebar nav (Dashboard/Tasks/Procurement/Inventory/Approvals/Insights/Settings), and ⌘K palette."
2. "Set up Supabase: Drizzle schema for the tables in PLAN.md §4, migrations, and a seed script that imports `Old_unorganised _data/*.xlsx` + the Task Board CSV."
3. "Build Supabase Auth with Google + Slack login, RBAC middleware per PLAN.md §10, and Row-Level Security."
4. "Build the Tasks module: grouped-by-department list (mirror the CSV) + Kanban toggle, manual CRUD, computed delay_days, realtime."
5. "Build Procurement (requests/POs/vendors/items) with the Zoho-aligned fields and pipeline view."
6. "Build Inventory (items/movements/alerts) with withdrawal form, reorder flags, expiry tiers."
7. "Build the Dashboard with Tremor: stat cards + charts + AI insights list from `/api/dashboard/summary`."
8. "Build the AI engine: provider interface (Gemini default), per-intent JSON schemas, classify+extract."
9. "Build Slack Bolt integration: events webhook, channel router, Confirm/Edit/Reject interactive cards, commit-on-confirm."
10. "Add cron jobs: SLA escalation, expiry sweep, stock-out forecast, nightly exec summary."

---

## 15. Production deployment architecture

```
Vercel (free)            Supabase (free)             Slack (free app)
- Next.js app            - Postgres + RLS            - Events → /api/slack/events
- API routes            - Auth (Google/Slack)        - Buttons → /api/slack/actions
- Vercel Cron ──────────► /api/cron/*                Gemini API (free tier)
  (nightly/SLA)          - Realtime, Storage          - server-side calls only
Domain: Vercel subdomain (free) or custom domain later.
Secrets: Vercel env vars (Slack signing secret, Supabase keys, Gemini key).
CI: GitHub → Vercel auto-deploy on push.
```

**Free-tier headroom at your scale:** Supabase 500MB DB / 50k MAU auth, Vercel 100GB-hrs functions, Slack unlimited for your workspace, Gemini free RPM/RPD — all comfortably above ~15 users posting daily. Only the Gemini quota is worth monitoring.

---

## Appendix A — Dependencies to install (for the build phase)

**Prereqs (install once):** Node.js LTS (≥20), Git, a Supabase account, a Slack workspace admin, a Google AI Studio (Gemini) API key.

**npm packages (when we start coding):**
```
# framework
next react react-dom typescript
# styling/ui
tailwindcss postcss autoprefixer  (+ shadcn/ui CLI)  lucide-react
class-variance-authority tailwind-merge clsx framer-motion
# data + db
@supabase/supabase-js @supabase/ssr
drizzle-orm drizzle-kit postgres
@tanstack/react-query zod
# dashboards
@tremor/react recharts date-fns
# slack + ai
@slack/bolt @slack/web-api
@google/generative-ai           # Gemini (free). Alt: @anthropic-ai/sdk, groq-sdk, ollama
# tooling
eslint prettier tsx dotenv
# spreadsheet import (one-time seed)
xlsx
```
Nothing above costs money. The only account that has a usage meter is Gemini (free tier).

---

## Appendix B — Decisions (LOCKED 2026-06-21)
1. **AI provider:** Build on **Gemini free tier now**, architected behind a provider interface so we **switch to pay-per-use Claude later** (best quality) once budget exists — a one-line config change. No code rewrite.
2. **Zoho:** **Standalone now, sync in Phase 3.** Keep Zoho-aligned fields (PO IDs, `AM/RM/KIT/xxx` SKUs) from day one so the Phase 3 two-way Zoho Books/Projects sync is clean.
3. **Confirm flow:** **Auto-commit high-confidence extractions.** Above a confidence threshold the record goes live automatically (Slack posts an FYI card with an [Undo]/[Edit] option); below threshold or ambiguous → posts a **[Confirm] [Edit] [Reject]** card and waits. Threshold starts conservative and loosens as the AI proves accurate. Every auto-commit is written to `audit_log` and is reversible.
