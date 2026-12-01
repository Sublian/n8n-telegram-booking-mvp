param(
  [int]$Port = 5678,
  [string]$EnvPath = '.env',
  [string]$ComposeFile = 'docker-compose.yml',
  [string]$Container = 'n8n'
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$envPath = (Resolve-Path $EnvPath).Path
$envLine = Get-Content $envPath -Encoding UTF8 | Where-Object { $_ -match '^N8N_PUBLIC_URL=' } | Select-Object -First 1
$url = if ($envLine) { ($envLine -split '=', 2)[1].Trim() } else { '' }

function Test-Healthy([string]$uri) {
  try {
    $r = Invoke-WebRequest -Uri $uri -UseBasicParsing -TimeoutSec 10
    return $r.StatusCode -eq 200
  } catch {
    return $false
  }
}

$local = Test-Healthy "http://localhost:$Port/healthz"
$public = if ($url -and $url -notmatch 'localhost') { Test-Healthy ($url.TrimEnd('/') + '/healthz') } else { $local }

if ($local -and $public) {
  Write-Host "Instancia $Container OK (puerto $Port, túnel $url)"
  exit 0
}

Write-Host "Instancia $Container caída (local=$local, público=$public). Reconectando..." -ForegroundColor Yellow
& (Join-Path $PSScriptRoot 'reconnect-tunnel.ps1') -Port $Port -EnvPath $envPath -ComposeFile $ComposeFile -Container $Container
