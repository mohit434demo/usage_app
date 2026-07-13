param(
  [string]$Fqdn = "dpowgors6mzezmdbgkq6kswzxa-3ckz5su47gnevfcablky42jtsu.database.fabric.microsoft.com",
  [string]$Db = "usage-app-3406f638-7c47-4111-bc15-f57dfcc1fa42",
  [string]$JsonPath = "scripts/estate.json"
)

$ErrorActionPreference = "Stop"
$estate = Get-Content $JsonPath -Raw | ConvertFrom-Json
$tok = (az account get-access-token --resource https://database.windows.net/ --query accessToken -o tsv)

$conn = New-Object System.Data.SqlClient.SqlConnection
$conn.ConnectionString = "Server=tcp:$Fqdn,1433;Database=$Db;Encrypt=True;Connect Timeout=60"
$conn.AccessToken = $tok
$conn.Open()

function J($v) {
  if ($null -eq $v) { return "[]" }
  $s = ConvertTo-Json -InputObject @($v) -Compress -Depth 6
  if ([string]::IsNullOrEmpty($s)) { return "[]" }
  return [string]$s
}

$tx = $conn.BeginTransaction()
try {
  # Clear any prior partial data so seeding is idempotent.
  foreach ($t in @("GovernanceActions", "Reports", "Connections")) {
    $c = $conn.CreateCommand(); $c.Transaction = $tx; $c.CommandText = "DELETE FROM $t"; [void]$c.ExecuteNonQuery()
  }

  $cc = $conn.CreateCommand(); $cc.Transaction = $tx
  $cc.CommandText = "INSERT INTO Connections (name,type,gateway,credential,createdBy,createdDate,datasets) VALUES (@name,@type,@gw,@cred,@by,@dt,@ds)"
  foreach ($p in @("name","type","gw","cred","by","dt","ds")) { [void]$cc.Parameters.Add("@$p",[System.Data.SqlDbType]::NVarChar,4000) }
  foreach ($x in $estate.connections) {
    $cc.Parameters["@name"].Value = [string]$x.name
    $cc.Parameters["@type"].Value = [string]$x.type
    $cc.Parameters["@gw"].Value   = [string]$x.gateway
    $cc.Parameters["@cred"].Value = [string]$x.credential
    $cc.Parameters["@by"].Value   = [string]$x.createdBy
    $cc.Parameters["@dt"].Value   = [string]$x.createdDate
    $cc.Parameters["@ds"].Value   = (J $x.datasets)
    [void]$cc.ExecuteNonQuery()
  }

  $rc = $conn.CreateCommand(); $rc.Transaction = $tx
  $rc.CommandText = "INSERT INTO Reports (name,workspace,type,department,domain,owner,ownerEmail,dataset,tags,columns,measures,createdDate,lastAccessed,views30,views60,views90,totalViews,accessFrequency,trend) VALUES (@name,@ws,@type,@dept,@domain,@owner,@email,@dataset,@tags,@cols,@meas,@created,@last,@v30,@v60,@v90,@tot,@af,@trend)"
  foreach ($p in @("name","ws","type","dept","domain","owner","email","dataset","tags","cols","meas","created","last","trend")) { [void]$rc.Parameters.Add("@$p",[System.Data.SqlDbType]::NVarChar,4000) }
  foreach ($p in @("v30","v60","v90","tot","af")) { [void]$rc.Parameters.Add("@$p",[System.Data.SqlDbType]::Int) }
  foreach ($x in $estate.reports) {
    $rc.Parameters["@name"].Value    = [string]$x.name
    $rc.Parameters["@ws"].Value      = [string]$x.workspace
    $rc.Parameters["@type"].Value    = [string]$x.type
    $rc.Parameters["@dept"].Value    = [string]$x.department
    $rc.Parameters["@domain"].Value  = [string]$x.domain
    $rc.Parameters["@owner"].Value   = [string]$x.owner
    $rc.Parameters["@email"].Value   = [string]$x.ownerEmail
    $rc.Parameters["@dataset"].Value = [string]$x.dataset
    $rc.Parameters["@tags"].Value    = (J $x.tags)
    $rc.Parameters["@cols"].Value    = (J $x.columns)
    $rc.Parameters["@meas"].Value    = (J $x.measures)
    $rc.Parameters["@created"].Value = [string]$x.createdDate
    $rc.Parameters["@last"].Value    = [string]$x.lastAccessed
    $rc.Parameters["@v30"].Value     = [int]$x.views30
    $rc.Parameters["@v60"].Value     = [int]$x.views60
    $rc.Parameters["@v90"].Value     = [int]$x.views90
    $rc.Parameters["@tot"].Value     = [int]$x.totalViews
    $rc.Parameters["@af"].Value      = [int]$x.accessFrequency
    $rc.Parameters["@trend"].Value   = (J $x.trend)
    [void]$rc.ExecuteNonQuery()
  }

  $tx.Commit()
} catch {
  $tx.Rollback()
  Write-Output "SEED FAILED: $($_.Exception.Message)"
  $conn.Close()
  exit 1
}

$q = $conn.CreateCommand()
$q.CommandText = "SELECT 'Reports' t, COUNT(*) n FROM Reports UNION ALL SELECT 'Connections', COUNT(*) FROM Connections UNION ALL SELECT 'GovernanceActions', COUNT(*) FROM GovernanceActions"
$r = $q.ExecuteReader(); while ($r.Read()) { "{0,-20} {1}" -f $r[0], $r[1] }; $r.Close()
$conn.Close()
