param([switch]$Demo)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if (!(Test-Path .env)) {
  $db='Pg9'+[guid]::NewGuid().ToString('N')
  $seed='Lib9'+[guid]::NewGuid().ToString('N')
  Set-Content .env -Encoding ascii -Value @("DB_PASSWORD=$db","SEED_PASSWORD=$seed","DEMO=$($Demo.IsPresent.ToString().ToLowerInvariant())")
}
docker compose up -d --build
if ($LASTEXITCODE) { throw "Compose failed" }
Write-Output 'Open http://127.0.0.1:5088'
