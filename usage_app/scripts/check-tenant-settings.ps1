$ErrorActionPreference = 'Stop'
$tok = az account get-access-token --resource https://api.fabric.microsoft.com --query accessToken -o tsv
$H = @{ Authorization = "Bearer $tok" }
$settings = Invoke-RestMethod -Method Get -Uri 'https://api.fabric.microsoft.com/v1/admin/tenantsettings' -Headers $H
$m = $settings.tenantSettings | Where-Object { $_.title -match 'metadata|detailed|DAX|mashup|expression' }
if (-not $m) { Write-Host "No matching settings found." }
foreach ($s in $m) {
  Write-Host ("title      : " + $s.title)
  Write-Host ("settingName: " + $s.settingName)
  Write-Host ("enabled    : " + $s.enabled)
  Write-Host ("scopedSGs  : " + $s.canSpecifySecurityGroups)
  if ($s.enabledSecurityGroups) {
    Write-Host ("groups     : " + (($s.enabledSecurityGroups | ForEach-Object { $_.name }) -join ', '))
  }
  Write-Host "---"
}
