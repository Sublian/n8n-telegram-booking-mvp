$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$envLine = Get-Content .env -Encoding UTF8 | Where-Object { $_ -match '^N8N_PUBLIC_URL=' } | Select-Object -First 1
$url = if ($envLine) { ($envLine -split '=', 2)[1].Trim() } else { '' }

if (-not $url) {
    Write-Host 'N8N_PUBLIC_URL vacía; no hay túnel que monitorear.'
    exit 0
}

$healthy = $false
try {
    $r = Invoke-WebRequest -Uri ($url.TrimEnd('/') + '/healthz') -UseBasicParsing -TimeoutSec 15
    $healthy = $r.StatusCode -eq 200
} catch {
    $healthy = $false
}

if ($healthy) {
    Write-Host "Túnel OK: $url"
} else {
    Write-Host "Túnel caído ($url). Reconectando..." -ForegroundColor Yellow
    & (Join-Path $PSScriptRoot 'reconnect-tunnel.ps1')
}
