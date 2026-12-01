param(
  [string]$Container = 'n8n',
  [string]$BackupRoot = ''
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
if (-not $BackupRoot) { $BackupRoot = Join-Path $root 'backups' }
New-Item -ItemType Directory -Path $BackupRoot -Force | Out-Null

$stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
$dest = Join-Path $BackupRoot "n8n_$stamp"
New-Item -ItemType Directory -Path $dest -Force | Out-Null

Write-Host "Creando respaldo de $Container..." -ForegroundColor Cyan
docker cp (Join-Path $root 'scripts\backup-db.js') "${Container}:/tmp/backup-db.js" | Out-Null
docker exec $Container node /tmp/backup-db.js

docker cp "${Container}:/home/node/.n8n/backup.sqlite" (Join-Path $dest 'database.sqlite') | Out-Null
docker cp "${Container}:/home/node/.n8n/config" (Join-Path $dest 'config') | Out-Null
docker exec $Container rm -f /home/node/.n8n/backup.sqlite | Out-Null

Get-ChildItem $BackupRoot -Directory | Sort-Object CreationTime -Descending | Select-Object -Skip 7 | Remove-Item -Recurse -Force

$size = [math]::Round(((Get-ChildItem $dest -Recurse | Measure-Object Length -Sum).Sum / 1MB), 2)
Write-Host "Backup listo: $dest ($size MB)" -ForegroundColor Green
Write-Host "Incluye database.sqlite y config (clave de credenciales). No subir a git." -ForegroundColor Yellow
