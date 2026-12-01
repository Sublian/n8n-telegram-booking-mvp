param(
  [int]$Port = 5678,
  [string]$EnvPath = '.env',
  [string]$Container = 'n8n'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$envPath = (Resolve-Path $EnvPath).Path
$line = Get-Content $envPath -Encoding UTF8 | Where-Object { $_ -match '^N8N_PUBLIC_URL=' } | Select-Object -First 1
$url = if ($line) { ($line -split '=', 2)[1].Trim() } else { '' }

function Test-Healthy([string]$uri) {
  try {
    $r = Invoke-WebRequest -Uri $uri -UseBasicParsing -TimeoutSec 5
    return $r.StatusCode
  } catch {
    return 'down'
  }
}

$container = docker ps --filter "name=^/$Container$" --format '{{.Names}} {{.Status}}'
if (-not $container) { $container = 'not running' }
$local = Test-Healthy "http://localhost:$Port/healthz"
$public = if ($url -and $url -notmatch 'localhost') { Test-Healthy ($url.TrimEnd('/') + '/healthz') } else { $local }

[pscustomobject]@{
  Instancia  = $Container
  Contenedor = $container
  Puerto     = $Port
  Local      = $local
  Publico    = $public
  URL        = $url
} | Format-List
