# Power BI Report Monitoring & Optimization — App Specification

## Overview

Report Optimizer is a Fabric app that gives BI teams **visibility, optimization,
and governance** over their Power BI estate within a **single Fabric workspace**.
As the number of reports and dashboards in this workspace grows, it becomes hard
to know what exists, what's actually being used, and what's been rebuilt over and
over. This app answers those questions in one place.

> **Scope:** This app is scoped to a **single Fabric workspace**. All inventory,
> usage signals, duplication analysis, and governance actions apply only to the
> reports, dashboards, and semantic models that live in that workspace. No other
> workspaces are tracked or affected.
>
> **Note:** The app currently runs on **sample data** for demonstration purposes.

It tracks how every report in the workspace is used, flags the ones nobody opens
anymore, keeps a searchable catalog of what already exists in the workspace,
spots duplication across those reports, and helps developers reuse existing
assets instead of rebuilding from scratch. The goal is a leaner, better-governed
workspace and a faster path from request to delivery.

The app combines at-a-glance governance dashboards, drill-down usage exploration,
bulk cleanup actions, a duplication-detection view, a developer "request
assistant," and a natural-language Q&A box so users get answers without writing
queries.

## Who It's For

- **Power BI developers** — find a reusable base before building something new,
  and see exactly what's already out there.
- **BI governance teams** — monitor the health of the whole estate, track
  inactivity and duplication, and drive cleanup.
- **Report owners and admins** — see usage of the reports they own, review
  flagged items, and decide what to keep, consolidate, or retire.

Each group sees the app through their own lens — Admins get the full governance
and bulk-action view, Developers get the catalog and request assistant, and
Viewers get read-only insight into usage and trends.

## What the App Does

### 1. Home / Overview (landing screen)
The first thing users see — a health snapshot of the entire workspace report
estate.

- Headline KPI cards: **Total Reports**, **% Inactive**, **Duplication Ratio**,
  **Active Reports**, **Reports Trending Up**, and **Reports Flagged for Review**.
- A quick split of the estate into **Active / Low Usage / Inactive**.
- Highlights of the **most-used** and **least-used** dashboards.
- Shortcuts into cleanup (Inactive Reports) and discovery (Report Catalog).

### 2. Report Usage Explorer
A working screen for understanding *how* reports are used.

- Report-level usage: **views, access frequency, and active vs. inactive** status.
- **Usage trend over time** so users can see what's gaining or losing traction.
- Filters/slicers for **department** and **time window**
  (last 30 / 60 / 90 days), within the workspace.
- Drill from a usage chart down to a single report's access history.

✅ Outcome: identify unused or low-value reports for cleanup.

### 3. Inactive Reports
A focused cleanup workspace.

- Every report automatically classified as **Active**, **Low Usage**, or
  **Inactive** based on a **configurable inactivity threshold**.
- For each report: **last accessed date** and **owner metadata**.
- **Bulk actions** — select many reports at once to **flag for review** or
  **mark for deletion**.
- Built to handle the full set of reports in the workspace without losing the user
  in the volume.

✅ Outcome: reduce clutter across the report estate.

### 4. Report Catalog
A centralized, searchable index of everything that exists.

- A complete inventory of **all dashboards and reports in the workspace** and their
  associated **datasets / semantic models**.
- Metadata for each report: **columns used, measures / calculations**, and
  **business-domain tags**.
- Search and filter by name, owner, domain, or underlying dataset.

✅ Outcome: visibility into what already exists, so teams discover before they
rebuild.

### 5. Duplication Insights
Surfaces overlap so teams can consolidate.

- Analyzes overlap across reports by **shared columns** and **shared measures**.
- Shows a **% similarity** between reports and the **closest matching existing
  report** for any given one.
- A similarity matrix / ranked list of the most redundant dashboards.
- Recommendations to **reuse instead of rebuild** or **extend an existing
  dashboard**.

✅ Outcome: reduce duplication and improve development efficiency.

### 6. Request Assistant (Developer Assist)
Turns a new reporting request into a reuse decision.

- User enters a **new report request** (the fields/metrics they need).
- The app **matches it against existing reports** and suggests a **reusable base
  report** plus the **delta metrics** still needed.
- A **side-by-side comparison** of existing vs. requested fields makes the gap
  obvious.

✅ Outcome: faster delivery and more standardization — avoid rebuilding when most
of the content already exists.

### 7. Ask a Question (natural-language Q&A)
A built-in question box where users type plain-English questions and get answers,
lists, and visuals back. It's designed to handle the questions these teams ask
most:

- "Show me unused reports in the last 90 days."
- "Which 10 reports can be consolidated into 2?"
- "What are the top 5 redundant dashboards by column overlap?"
- "What can I build on Report X to add 3 more KPIs?"
- "Which departments own the most inactive reports?"
- "How many dashboards do we have in the workspace, and how many are duplicates?"

## Key Metrics Available Throughout

| Metric | What it tells the user |
|--------|------------------------|
| Total Reports | Size of the overall report estate |
| Active / Low Usage / Inactive | Health breakdown of the estate |
| % Inactive | Share of reports nobody is using |
| Duplication Ratio | How much of the estate is redundant |
| Views & Access Frequency | How heavily each report is used |
| Last Accessed Date | When a report was last opened |
| Usage Trend | Whether usage is growing or declining over time |
| % Similarity | Overlap between two reports |
| Top vs. Least Used | Which dashboards earn their keep |

## How Users Move Through It

- **Global filters** for department and time window apply across screens, so a
  user can narrow to a slice (e.g., "Finance reports, last 90 days") within
  the workspace and have every view update.
- **Drill paths** let users go from a governance KPI → a usage chart → a report's
  detail → its catalog entry and duplication matches without losing context.
- **From insight to action** — a report spotted as inactive or redundant can be
  flagged, marked for deletion, or sent to the Request Assistant for reuse,
  right where it's found.
- **Role-aware experience** — Admins see bulk governance actions, Developers see
  catalog and request tools, Viewers get read-only insight.
- **Consistent definitions** everywhere: "inactive," "duplicate," and the usage
  measures mean the same thing on every screen.

## What the App Will Look and Feel Like

- Clean, card-and-chart dashboard layout organized into the screens above, with
  navigation across Overview, Usage Explorer, Inactive Reports, Catalog,
  Duplication Insights, and Request Assistant.
- KPI cards on top, supporting charts (trend lines, bar/column comparisons,
  similarity matrix) in the middle, and detail/action tables below — the standard
  "summary down to detail" reading flow.
- Tables built for scale: searchable, sortable, multi-select, and paginated so
  thousands of reports stay manageable.
- A persistent question box so users always have a natural-language entry point.
- Status is color-cued — inactive, low-usage, and highly-redundant reports stand
  out immediately so the items that need attention surface first.
- Data refreshes on a **daily schedule** so usage, inventory, and duplication
  insights stay current.

## Data It Draws On

The app reflects the Power BI contents of a **single Fabric workspace**: every
report and dashboard in that workspace, its associated datasets and semantic
models, the columns and measures each one uses, owner and business-domain
metadata, and the usage signals (views, access frequency, last-accessed dates)
that power activity classification and trend analysis. Every number and list in
the app traces back to this workspace inventory, so insights stay consistent no
matter which screen the user is on. (The app currently uses **sample data** for
demonstration.)

## Success Criteria

- A measurable **reduction in total report count** as inactive and redundant
  reports are retired.
- An **increase in reused dashboards** instead of rebuilt ones.
- A **faster report delivery cycle**, helped by the Request Assistant.
- **Improved governance visibility** for decision-makers across the estate.
