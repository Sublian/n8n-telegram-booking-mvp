param(
  [Parameter(Mandatory = $true)]
  [string]$BackupDir,
  [string]$Container = 'n8n'
)

$ErrorActionPreference = 'Stop'

$dir = Resolve-Path $BackupDir
$dbFile = Join-Path $dir 'database.sqlite'
$cfgFile = Join-Path $dir 'config'
if (-not (Test-Path $dbFile)) { throw "No se encontró $dbFile" }

Write-Host "Deteniendo $Container..." -ForegroundColor Cyan
docker stop $Container | Out-Null

docker cp $dbFile "${Container}:/home/node/.n8n/database.sqlite"
if (Test-Path $cfgFile) {
  docker cp $cfgFile "${Container}:/home/node/.n8n/config"
  Write-Host "Config restaurado." -ForegroundColor Yellow
}

Write-Host "Iniciando $Container..." -ForegroundColor Cyan
docker start $Container | Out-Null
Start-Sleep -Seconds 10
docker ps --filter "name=^/$Container$" --format "{{.Names}} {{.Status}}"

Write-Host "Restaurado. Revisa el túnel y el webhook de Telegram de $Container." -ForegroundColor Yellow
