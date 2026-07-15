$ErrorActionPreference = 'Stop'
$tok = az account get-access-token --resource https://analysis.windows.net/powerbi/api --query accessToken -o tsv
$H = @{ Authorization = "Bearer $tok"; 'Content-Type' = 'application/json' }
$wsId = '917fe734-fa70-4ad0-9080-478c3ad45d37'
$body = @{ workspaces = @($wsId) } | ConvertTo-Json
$scan = Invoke-RestMethod -Method Post -Uri 'https://api.powerbi.com/v1.0/myorg/admin/workspaces/getInfo?datasetSchema=true&datasetExpressions=true&lineage=true' -Headers $H -Body $body
$scanId = $scan.id
do {
  Start-Sleep -Seconds 3
  $st = Invoke-RestMethod -Method Get -Uri "https://api.powerbi.com/v1.0/myorg/admin/workspaces/scanStatus/$scanId" -Headers $H
} while ($st.status -ne 'Succeeded')
$res = Invoke-RestMethod -Method Get -Uri "https://api.powerbi.com/v1.0/myorg/admin/workspaces/scanResult/$scanId" -Headers $H
$ds = $res.workspaces.datasets
Write-Host "Datasets scanned: $($ds.Count)"
$total = 0
foreach ($d in $ds) {
  $tbls = 0; $cols = 0; $meas = 0
  if ($d.tables) {
    $tbls = $d.tables.Count
    foreach ($t in $d.tables) {
      if ($t.columns) { $cols += $t.columns.Count }
      if ($t.measures) { $meas += $t.measures.Count }
    }
  }
  $total += $tbls
  ("{0,-45} tables={1,-3} cols={2,-4} measures={3}" -f $d.name, $tbls, $cols, $meas) | Write-Host
}
Write-Host "TOTAL_TABLES=$total"
