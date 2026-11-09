$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$cf = "C:\Program Files (x86)\cloudflared\cloudflared.exe"
if (-not (Test-Path $cf)) {
    $cmd = Get-Command cloudflared -ErrorAction SilentlyContinue
    if ($cmd) { $cf = $cmd.Source }
}
if (-not $cf -or -not (Test-Path $cf)) {
    throw "cloudflared no encontrado. Instálalo con: winget install --id Cloudflare.cloudflared"
}

Write-Host "Deteniendo cloudflared anterior..." -ForegroundColor Cyan
Get-Process cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2

$out = Join-Path $env:TEMP 'cf-n8n.out'
$err = Join-Path $env:TEMP 'cf-n8n.err'
Remove-Item $out, $err -ErrorAction SilentlyContinue

Write-Host "Levantando túnel nuevo..." -ForegroundColor Cyan
Start-Process -FilePath $cf -ArgumentList 'tunnel --url http://localhost:5678' `
    -RedirectStandardOutput $out -RedirectStandardError $err -WindowStyle Hidden

$url = $null
for ($i = 0; $i -lt 40; $i++) {
    Start-Sleep -Seconds 2
    if (Test-Path $err) {
        $m = Select-String -Path $err -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' | Select-Object -First 1
        if ($m) {
            $url = [regex]::Match($m.Line, 'https://[a-z0-9-]+\.trycloudflare\.com').Value
            break
        }
    }
}
if (-not $url) {
    throw "No se pudo obtener la URL del túnel. Revisa $err"
}
Write-Host "Nueva URL: $url" -ForegroundColor Green

$envPath = Join-Path $root '.env'
$content = Get-Content $envPath -Raw -Encoding UTF8
$content = $content -replace '(?m)^N8N_PUBLIC_URL=.*$', "N8N_PUBLIC_URL=$url"
[System.IO.File]::WriteAllText($envPath, $content, (New-Object System.Text.UTF8Encoding($false)))

Write-Host "Recreando n8n con la URL nueva..." -ForegroundColor Cyan
docker compose up -d

$healthy = $false
for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Seconds 2
    try {
        $h = Invoke-WebRequest -Uri 'http://localhost:5678/healthz' -UseBasicParsing -TimeoutSec 10
        if ($h.StatusCode -eq 200) { $healthy = $true; break }
    } catch {}
}
if (-not $healthy) { Write-Warning 'n8n local no respondió 200 todavía.' }

Write-Host "Registrando webhook de Telegram..." -ForegroundColor Cyan
docker cp (Join-Path $root 'scripts\set-telegram-webhook.js') n8n:/tmp/set-telegram-webhook.js | Out-Null
docker exec n8n node /tmp/set-telegram-webhook.js

Write-Host "Listo. Túnel: $url" -ForegroundColor Green
