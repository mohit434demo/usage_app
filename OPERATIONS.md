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
which only returns dataset schema when two tenant admin settings are **enabled**.
Until they are, the report side-panel shows **Columns used (0)** and
**Measures / calculations (0)** for every report.

### Enable the settings

In the **Fabric / Power BI Admin portal → Tenant settings → "Admin API settings"**:

1. **Enhance admin APIs responses with detailed metadata** → **Enabled**
   (for the whole organization, or a security group that includes your admin
   account) → **Apply**.
2. **Enhance admin APIs responses with DAX and mashup expressions** → **Enabled**
   → **Apply**.

Allow a few minutes for the settings to propagate.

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

- `tables = 0` for **all** datasets → the settings are still off / not propagated.
- `tables > 0` → schema is available; re-run the refresh (section 3) and the
  columns/measures will populate.

> A genuinely empty/thin model can legitimately show `tables = 0` even when the
> settings are on — but if **every** dataset is 0, it's the tenant setting.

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
