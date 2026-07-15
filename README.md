# Report Optimizer — Power BI Usage & Governance App

A Microsoft **Fabric data app** (built on the **Rayfin** framework) that gives BI
teams **visibility, optimization, and governance** over the Power BI estate
across an entire Fabric **tenant**. It inventories every report, dashboard, and
semantic model across all workspaces, tracks how each is used, flags the ones
nobody opens, spots duplication, and helps developers reuse existing assets
instead of rebuilding.

> The full product specification is in **[usage_spec.md](usage_spec.md)**.
> The app itself lives in **[`usage_app/`](usage_app/)**.
> Day-2 admin tasks (enabling dataset metadata, usage lag, refresh, automation)
> are in **[OPERATIONS.md](OPERATIONS.md)**.

---

## What it does

Seven screens, one consistent set of definitions for "inactive," "duplicate,"
and the usage measures:

| Screen | Purpose |
| --- | --- |
| **Overview** | Estate health snapshot — Total Reports, % Inactive, Duplication Ratio, Active, Trending Up, Flagged. Active/Low‑Usage/Inactive split; most‑ and least‑used. |
| **Usage Explorer** | Per‑report views, access frequency, and active/inactive status, plus a **usage‑by‑workspace ranking** (bar chart showing each workspace's views and share of total), with **workspace**, department, and time‑window (30/60/90‑day) filters. |
| **Inactive Reports** | Auto‑classify Active / Low Usage / Inactive by a configurable threshold; bulk **flag for review** or **mark for deletion**. |
| **Report Catalog** | Searchable index of every report/dashboard and its dataset, columns, measures, owner, and domain tags. |
| **Duplication Insights** | Overlap by shared columns & measures, % similarity, closest matches, and reuse/extend recommendations. |
| **Request Assistant** | Turns a new reporting request into a reuse decision — matches requested fields to an existing base report + delta metrics. |
| **Ask a Question** | Plain‑English Q&A over the estate (unused reports, consolidation candidates, top redundant, etc.). |

Role‑aware: **Admins** get bulk governance, **Developers** get catalog + request
tools, **Viewers** get read‑only insight.

---

## Architecture

```
Fabric Portal (Entra SSO)
        │
        ▼
React + Vite SPA  ──(Rayfin client, GraphQL reads)──►  Rayfin App Backend (Fabric)
        ▲                                                      │
        │                                                      ▼
   reads estate                                    Fabric‑managed SQL database
                                                   (Reports, Connections,
                                                    GovernanceActions)
                                                              ▲
                                                    seeded from
                                                              │
        Power BI Admin APIs (inventory + Scanner schema + activity events)
```

- **Frontend:** React 19 + Vite + TypeScript + Tailwind. Auth via Fabric brokered
  SSO (`@microsoft/rayfin-auth-provider-fabric`).
- **Backend:** Rayfin data app deployed to a Fabric workspace. Entities in
  [`usage_app/rayfin/data/`](usage_app/rayfin/data) (`Report`, `Connection`,
  `GovernanceAction`) generate a Fabric‑managed **MSSQL** database exposed over
  Data API Builder (GraphQL/REST).
- **Data pipeline:** the estate is pulled **live from the tenant** via the Power
  BI admin REST APIs and seeded straight into the SQL database
  ([`usage_app/scripts/`](usage_app/scripts)).

The app is **real** (persistent SQL backend), not a static mock. See the
**Build Notes** in [usage_spec.md](usage_spec.md) for the Rayfin/Fabric gotchas
and how they were solved.

---

## Project layout

```
.
├── usage_spec.md              # Full product spec + Rayfin/Fabric build notes
└── usage_app/
    ├── rayfin/
    │   ├── rayfin.yml         # Fabric service config (auth + data + static hosting)
    │   └── data/              # @entity models → Fabric SQL schema
    │       ├── Report.ts  Connection.ts  GovernanceAction.ts  schema.ts
    ├── src/
    │   ├── pages/             # The seven screens
    │   ├── components/        # AppShell, tables, charts, drawers, layout
    │   ├── data/              # domain types + analytics (inactivity, duplication)
    │   ├── services/          # Rayfin client, auth services, estate repository
    │   └── state/             # AppState (loads estate, governance, filters)
    ├── scripts/
    │   ├── ingest-fabric.mjs  # Pull the real tenant estate from Power BI admin APIs
    │   └── seed-sql.ps1       # Bulk‑load the estate into the Fabric SQL database
    ├── AGENTS.md              # Loads Rayfin agent context (skill + MCP)
    └── package.json
```

---

## Prerequisites

- Node.js 18+ and npm
- Azure CLI (`az`) — signed in to the target tenant (`az login`)
- Access to a Fabric workspace and the **Rayfin CLI** (`@microsoft/rayfin-cli`,
  runnable via `npx`)
- For real‑data ingestion: **Fabric/Power BI tenant admin** rights

---

## Deploy to Fabric

All commands run from `usage_app/`.

```bash
# 1. Install
npm install

# 2. Sign in to Fabric (Entra ID) for the Rayfin CLI
npx rayfin login

# 3. Deploy the app + apply the SQL schema to a workspace (first deploy)
npx rayfin up --workspace "<Your Workspace>"

# 4. Verify
npx rayfin up status
```

`rayfin up` creates the Rayfin App Backend item, applies the data‑model schema to
the Fabric‑managed SQL database, and deploys the static frontend. Open the app
from the Fabric portal (it uses Fabric SSO — email/password only works locally).

> **First‑deploy tip:** if the app loads but shows *"GraphQL errors: Internal
> server error,"* re‑run `npx rayfin up` — the initial one‑shot deploy can apply
> the schema before the SQL service/DAB engine has fully reloaded; the second run
> re‑syncs runtime settings and fixes it. (Details in the Build Notes.)

Redeploy only the frontend after UI changes:

```bash
npx rayfin up staticapp deploy
```

---

## Load the real tenant estate

The app reads its data from the Fabric SQL database. Populate it from your live
tenant (requires tenant‑admin). From `usage_app/`:

```powershell
# Pull real inventory + dataset schema + ~30 days of usage, then seed the DB
$env:PBI_TOKEN = (az account get-access-token --resource https://analysis.windows.net/powerbi/api --query accessToken -o tsv)
node scripts/ingest-fabric.mjs
powershell -File scripts/seed-sql.ps1 -JsonPath scripts/real-estate.json
```

Then reload the app. Re‑run anytime to refresh (e.g., after adding reports or
generating more views).

For real **columns/measures** (Catalog + Duplication), enable two tenant admin
settings first (Admin portal → Tenant settings → *Admin API settings*):
**"Enhance admin APIs responses with detailed metadata"** and **"…with DAX and
mashup expressions."** Usage/last‑accessed come from the audit log, which retains
~30 days — reports with no recent views legitimately read as inactive.

> `scripts/real-estate.json` is **git‑ignored** because it contains real report
> names and owner emails. Regenerate it locally with the command above.

---

## Local development

```bash
cd usage_app
npm run dev      # deploys backend, runs Vite locally
npm run build    # production build
npm run lint     # ESLint
npm run test     # Vitest
```

---

## Rayfin agent prompts & commands

This project ships Rayfin agent context in
[`usage_app/AGENTS.md`](usage_app/AGENTS.md), which loads the `rayfin` skill and
MCP server. Useful when recreating or extending the app with an AI agent.

**Rayfin CLI reference**

```bash
npx rayfin login                     # Entra sign‑in
npx rayfin up --workspace "<name>"   # deploy app + apply schema (canonical)
npx rayfin up status                 # check deployment health
npx rayfin up db apply --force       # schema‑only (destructive changes)
npx rayfin up staticapp deploy       # redeploy static frontend only
npx rayfin docs search '<topic>'     # version‑locked Rayfin docs
```

**Example prompts to give an AI coding agent** (with the Rayfin skill loaded):

- *"Define Rayfin entities for `Report`, `Connection`, and `GovernanceAction` in
  `rayfin/data/`. Store variable arrays (tags, columns, measures, trend) as JSON
  in `@text({ max })` columns and use `@set` only for fixed enums. Every entity
  gets `@authenticated('*')`. Register them in `schema.ts`."*
- *"Deploy this Rayfin app to the `<Workspace>` Fabric workspace with
  `rayfin up`, then run `rayfin up status`. If the first run returns an internal
  server error, run `rayfin up` again."*
- *"Seed the Fabric SQL database directly (TDS + an Entra token for
  `https://database.windows.net/`) — do not rely on GraphQL create mutations,
  which are unreliable on the Fabric backend."*
- *"Ingest the real tenant estate from the Power BI admin APIs (`admin/groups`
  `$expand`, the Scanner `getInfo`, and `activityevents`) and re‑seed the DB."*

The full set of pitfalls and resolutions (schema/`NVARCHAR(MAX)`, deploy timing,
SSO‑only auth, direct‑SQL seeding, admin‑API ingestion, audit retention) is in
the **Build Notes** section of [usage_spec.md](usage_spec.md).

---

## Notes & limitations

- `department` is not a Power BI concept — it's derived by keyword‑matching
  report/workspace/dataset names into the app's fixed buckets.
- Governance actions (flag / mark‑for‑deletion) write via GraphQL mutations,
  which can be unreliable on the Fabric backend; the UI degrades gracefully if a
  write doesn't persist.
- This app reads Power BI **metadata and usage signals**; it does not read the
  data inside reports.
