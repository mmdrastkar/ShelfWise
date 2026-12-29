$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if (!(Test-Path .env)) {
  $db='Sql!9'+[guid]::NewGuid().ToString('N')
  $seed='Lib!9'+[guid]::NewGuid().ToString('N')
  Set-Content .env -Encoding ascii -Value @("DB_PASSWORD=$db","SEED_PASSWORD=$seed","DEMO=true")
}
docker compose up -d --build
if ($LASTEXITCODE) { throw "Compose failed" }
Write-Output 'Open http://localhost:5088'
