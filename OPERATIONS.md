# Operations & Admin Guide

Operational notes for running the Report Optimizer app against a real Microsoft
Fabric / Power BI tenant. See [README.md](README.md) for the app overview and
deploy steps, and [usage_spec.md](usage_spec.md) for the full spec + build notes.

All commands run from `usage_app/` and assume you are signed in to the Azure CLI
as a **Fabric / Power BI tenant admin**:

```powershell
az login
```

---

## 1. Enable dataset metadata (columns & measures)

The **Report Catalog** and **Duplication Insights** screens rely on each
dataset's columns and measures. These come from the Power BI **Scanner API**,
which only returns a model's tables/columns/measures when **all** of the
following are true. If any one is missing, the report side-panel shows
**Columns used (0)** and **Measures / calculations (0)**.

**Requirements checklist**

1. Both **Admin API** settings enabled **for the entire organization**.
2. The **Fabric capacity** hosting the workspaces is **active** (not paused).
3. Each semantic model has been **refreshed or republished at least once**,
   *after* 1 and 2.
4. **Propagation time** allowed (the entire-org change can take up to ~1 hour to
   reach the Scanner backend).

### Step 1 — Enable both settings for the *entire organization*

In the **Fabric / Power BI Admin portal → Tenant settings → "Admin API settings"**,
for **each** of:

- **Enhance admin APIs responses with detailed metadata**
- **Enhance admin APIs responses with DAX and mashup expressions**

toggle **Enabled**, set **Apply to → The entire organization**, then **Apply**.

> **Gotcha (the one that bit us):** "Enabled" alone is *not* enough. If a setting
> is left on **"Specific security groups"** with an empty or non-matching group,
> the scanner silently returns **no schema** even though the toggle reads
> Enabled. Use **"The entire organization"** (or a security group that actually
> contains the user/service principal running the scan). This mode switch is
> **portal-only** — the *Update Tenant Setting* REST API can edit group lists but
> cannot flip a setting to entire-org.

### Step 2 — Make sure the capacity is running

A **paused/suspended Fabric capacity** can't process its semantic models, so the
scanner returns them **without** schema and a direct query fails with
`Failed to open the MSOLAP connection`. Resume the capacity before scanning.

### Step 3 — Refresh each model once

A semantic model that has **never been refreshed or republished** is returned
with its name and lineage but **no tables/columns**. Refresh (or republish) each
model at least once **after** Steps 1–2 so the engine captures the enhanced
metadata. DirectQuery-only models also need an action (a report built or viewed
on them).

### Step 4 — Allow propagation, then verify

The entire-org change can take **up to ~1 hour** to reach the Scanner backend.
The tenant-settings REST flag (`canSpecifySecurityGroups`) trails the portal, so
**re-check with an actual scan** rather than trusting the flag.

### Verify the settings took effect

Run a scan against one workspace and confirm datasets now report `tables > 0`:

```powershell
$tok = (az account get-access-token --resource https://analysis.windows.net/powerbi/api --query accessToken -o tsv)
$h = @{ Authorization = "Bearer $tok"; "Content-Type" = "application/json" }
$g = Invoke-RestMethod -Uri "https://api.powerbi.com/v1.0/myorg/admin/groups?`$top=200" -Headers $h
$ws = $g.value | Where-Object { $_.name -eq '<Your Workspace>' }
$body = @{ workspaces = @($ws.id) } | ConvertTo-Json
$scan = Invoke-RestMethod -Method Post -Headers $h -Body $body `
  -Uri "https://api.powerbi.com/v1.0/myorg/admin/workspaces/getInfo?datasetSchema=true&datasetExpressions=true&lineage=true&datasourceDetails=true"
do { Start-Sleep 2; $st = Invoke-RestMethod -Uri "https://api.powerbi.com/v1.0/myorg/admin/workspaces/scanStatus/$($scan.id)" -Headers $h } while ($st.status -notin 'Succeeded','Failed')
$res = Invoke-RestMethod -Uri "https://api.powerbi.com/v1.0/myorg/admin/workspaces/scanResult/$($scan.id)" -Headers $h
$res.workspaces[0].datasets | ForEach-Object { "$($_.name): tables=$(@($_.tables).Count)" }
```

- `tables = 0` for **all** datasets → a requirement above is still unmet
  (settings not entire-org, capacity paused, models unrefreshed, or not yet
  propagated).
- `tables > 0` → schema is available; re-run the refresh (section 3) and the
  columns/measures will populate.

> To confirm a model itself has schema — independent of the scanner and its
> propagation lag — query it directly (needs the capacity on and dataset access):
>
> ```powershell
> $tok = (az account get-access-token --resource https://analysis.windows.net/powerbi/api --query accessToken -o tsv)
> $h = @{ Authorization = "Bearer $tok"; "Content-Type" = "application/json" }
> $q = @{ queries = @(@{ query = 'EVALUATE ROW("cols", COUNTROWS(INFO.VIEW.COLUMNS()), "meas", COUNTROWS(INFO.VIEW.MEASURES()))' }) } | ConvertTo-Json -Depth 6
> Invoke-RestMethod -Method Post -Headers $h -Body $q `
>   -Uri "https://api.powerbi.com/v1.0/myorg/groups/<workspaceId>/datasets/<datasetId>/executeQueries"
> ```
>
> A non-zero `cols`/`meas` here means the model is fine and you're just waiting on
> Scanner propagation. `Failed to open the MSOLAP connection` means the capacity
> is paused or the model has never been processed/refreshed.

---

## 2. Usage / views lag (audit log)

Usage signals (views, last-accessed, trend) come from the Power BI **audit log**
(`admin/activityevents`). Two things to know:

- **Ingestion delay:** a report you just opened will **not** appear immediately.
  Views typically surface within **~30 minutes**, but Microsoft's audit pipeline
  can take **up to a few hours**. A view count of 0 shortly after opening a
  report is expected, not a bug.
- **Retention:** only about the **last ~30 days** of activity are retained, so
  the 60/90-day windows reflect what is available. A report with no recent opens
  legitimately classifies as **Inactive**.

To check whether a specific view has landed in the audit log yet:

```powershell
$tok = (az account get-access-token --resource https://analysis.windows.net/powerbi/api --query accessToken -o tsv)
$h = @{ Authorization = "Bearer $tok" }
$today = (Get-Date).ToUniversalTime().ToString('yyyy-MM-dd')
$now = (Get-Date).ToUniversalTime().AddMinutes(-1).ToString('yyyy-MM-ddTHH:mm:ss.000Z')
$u = "https://api.powerbi.com/v1.0/myorg/admin/activityevents?startDateTime='${today}T00:00:00.000Z'&endDateTime='$now'"
$all = @(); do { $r = Invoke-RestMethod -Uri $u -Headers $h; $all += $r.activityEventEntities; if ($r.continuationUri) { $u = $r.continuationUri } } while ($r.continuationUri -and -not $r.lastResultSet)
$all | Where-Object { $_.Activity -match 'View' } | Select-Object CreationTime, Activity, ReportName, WorkSpaceName | Format-Table -Auto
```

---

## 3. Refresh the estate

The app reads from the Fabric SQL database. Re-pull the live tenant and re-seed
whenever your team adds workspaces/reports or generates new views. New
workspaces are picked up automatically (the ingest scans the whole tenant).

```powershell
$env:PBI_TOKEN = (az account get-access-token --resource https://analysis.windows.net/powerbi/api --query accessToken -o tsv)
node scripts/ingest-fabric.mjs
powershell -File scripts/seed-sql.ps1 -JsonPath scripts/real-estate.json
```

Then reload the app in the Fabric portal (close the tab and reopen it).

### Automate it (optional)

- **Windows:** wrap the three lines in a `.ps1` and schedule it with Task
  Scheduler (nightly/weekly).
- **CI (GitHub Actions / Azure DevOps):** a scheduled job using a
  **service principal** (`az login --service-principal`) with tenant read access,
  so no interactive login is needed.

---

## 4. Governance flags & refresh

Flag / mark-for-deletion actions are stored keyed to report IDs. Because a
refresh replaces the estate snapshot, those flags do **not** carry across a
refresh today. If you need them to persist, switch the seed to a keyed upsert
(match on report name + workspace) so decisions survive re-seeds.
