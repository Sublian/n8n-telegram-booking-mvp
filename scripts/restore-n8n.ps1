param(
  [Parameter(Mandatory = $true)]
  [string]$BackupDir
)
$ErrorActionPreference = 'Stop'

$dir = Resolve-Path $BackupDir
$dbFile = Join-Path $dir 'database.sqlite'
$cfgFile = Join-Path $dir 'config'
if (-not (Test-Path $dbFile)) { throw "No se encontró $dbFile" }

Write-Host "Deteniendo n8n..." -ForegroundColor Cyan
docker stop n8n | Out-Null

docker cp $dbFile n8n:/home/node/.n8n/database.sqlite
if (Test-Path $cfgFile) {
  docker cp $cfgFile n8n:/home/node/.n8n/config
  Write-Host "Config restaurado." -ForegroundColor Yellow
}

Write-Host "Iniciando n8n..." -ForegroundColor Cyan
docker start n8n | Out-Null
Start-Sleep -Seconds 10
docker ps --filter name=n8n --format "{{.Names}} {{.Status}}"

Write-Host "Restaurado. Revisa el túnel y el webhook de Telegram." -ForegroundColor Yellow
