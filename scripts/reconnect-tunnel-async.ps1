param(
  [int]$Port = 5678,
  [string]$EnvPath = '.env',
  [string]$ComposeFile = 'docker-compose.yml',
  [string]$Container = 'n8n'
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $root 'logs'
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$log = Join-Path $logDir "reconnect-$Container-$stamp.log"
$errLog = "$log.err"
$script = Join-Path $PSScriptRoot 'reconnect-tunnel.ps1'

$args = @(
  '-NoProfile',
  '-ExecutionPolicy', 'Bypass',
  '-File', "`"$script`"",
  '-Port', "$Port",
  '-EnvPath', "`"$EnvPath`"",
  '-ComposeFile', "`"$ComposeFile`"",
  '-Container', "`"$Container`""
)

$p = Start-Process -FilePath 'powershell.exe' -ArgumentList $args `
  -RedirectStandardOutput $log -RedirectStandardError $errLog `
  -WindowStyle Hidden -PassThru

Write-Output "PID=$($p.Id)"
Write-Output "LOG=$log"
Write-Output "ERROR_LOG=$errLog"
Write-Output "Puedes seguir el avance sin bloquear la sesión."
