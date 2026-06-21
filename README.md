# Adsys Ops

AI-powered operations command center for **Adsys MedTech** — tasks, procurement, inventory and approvals, driven by **Slack + manual entry**. Replaces the spreadsheet stack (Task Board, rack inventory, Zoho-aligned procurement) with one easy, self-updating system.

> Full product plan & architecture: see [PLAN.md](PLAN.md).

## Stack (all free-tier)

- **Next.js 15** (App Router) + **TypeScript** + **Tailwind** + shadcn-style UI
- **Drizzle ORM** on **Postgres** — local dev uses embedded **PGlite** (no account), production uses **Supabase**
- **AI Operations Engine** — rule-based extractor offline, **Google Gemini** free tier when keyed, **Claude** later (one-line switch)
- **Slack** — Events API + interactive buttons, plus a built-in local simulator
- Charts via **Recharts**, data via **TanStack Query**

## Run it locally (zero accounts needed)

```bash
npm install            # already done if node_modules exists
npm run setup          # create the schema in local PGlite (.pgdata)
npm run db:seed        # load the real Adsys sample data (94 tasks, 100 POs, 58 inventory items)
npm run dev            # http://localhost:3000
```

Open http://localhost:3000 → it redirects to the Dashboard. Use the **user switcher** (top-right) to try every role. Go to **Insights → Slack Inbox** to simulate a Slack message and watch it become a structured record.

### Useful scripts
| Script | What |
|---|---|
| `npm run setup` | apply migrations (local PGlite or cloud, per `APP_DB_MODE`) |
| `npm run db:seed` | (re)seed the sample data |
| `npm run db:generate` | regenerate SQL migrations after a schema change |
| `python scripts/extract_seed.py` | re-extract `lib/db/seed-data.json` from the spreadsheets |

## Going live (free) — the only things needed from you

Everything below is optional; the app fully works without it. Add each block to `.env.local` (copy from `.env.example`) when ready.

1. **Database → Supabase** (free): create a project, copy the connection string to `DATABASE_URL`, set `APP_DB_MODE=cloud`, run `npm run setup && npm run db:seed`.
2. **AI → Gemini** (free): get a key at https://aistudio.google.com, set `GEMINI_API_KEY` and `AI_PROVIDER=gemini`. (Later: `AI_PROVIDER=claude` + `ANTHROPIC_API_KEY` + `npm i @anthropic-ai/sdk`.)
3. **Auth → Google/Slack login**: set `AUTH_MODE=supabase` + the Supabase URL/keys.
4. **Slack** (free app at https://api.slack.com/apps): set `SLACK_BOT_TOKEN`, `SLACK_SIGNING_SECRET`, and `SLACK_CHANNEL_MAP`. Point Event Subscriptions at `/api/slack/events` and Interactivity at `/api/slack/actions`.
5. **Deploy**: push to GitHub → import into Vercel (free). Set the same env vars there.

The current integration status is always visible in-app under **Settings → Integrations & Environment**.

## Project layout

```
app/
  (app)/            dashboard, tasks, procurement, inventory, approvals, insights, settings
  api/slack/        events + actions webhooks
  api/sim/          local Slack simulator endpoint
components/
  ui/               shadcn-style primitives
  shared/           badges, stat cards, page header, empty state
  shell/            sidebar, topbar, command palette
  <module>/         per-feature components
lib/
  db/               drizzle schema, dual driver, setup, seed (+ seed-data.json)
  domain/           read/write business logic (used by UI + AI)
  ai/               provider interface (rules/gemini/claude), engine, prompts
  slack/            router, signature verify, cards, client
  auth/             session, RBAC, dev switcher
scripts/            extract_seed.py
Old_unorganised _data/   the original spreadsheets (reference only)
```
