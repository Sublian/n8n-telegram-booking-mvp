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
$composePath = (Resolve-Path $ComposeFile).Path

$cf = "C:\Program Files (x86)\cloudflared\cloudflared.exe"
if (-not (Test-Path $cf)) {
  $cmd = Get-Command cloudflared -ErrorAction SilentlyContinue
  if ($cmd) { $cf = $cmd.Source }
}
if (-not $cf -or -not (Test-Path $cf)) {
  throw "cloudflared no encontrado. Instálalo con: winget install --id Cloudflare.cloudflared"
}

Write-Host "Deteniendo cloudflared de la instancia (puerto $Port)..." -ForegroundColor Cyan
$pattern = "localhost:$Port"
Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -match [regex]::Escape($pattern) } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 2

$out = Join-Path $env:TEMP "cf-n8n-$Port.out"
$err = Join-Path $env:TEMP "cf-n8n-$Port.err"
Remove-Item $out, $err -ErrorAction SilentlyContinue

Write-Host "Levantando túnel para el puerto $Port..." -ForegroundColor Cyan
Start-Process -FilePath $cf -ArgumentList "tunnel --url http://localhost:$Port" `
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
if (-not $url) { throw "No se pudo obtener la URL del túnel. Revisa $err" }
Write-Host "Nueva URL: $url" -ForegroundColor Green

$content = Get-Content $envPath -Raw -Encoding UTF8
$content = $content -replace '(?m)^N8N_PUBLIC_URL=.*$', "N8N_PUBLIC_URL=$url"
[System.IO.File]::WriteAllText($envPath, $content, (New-Object System.Text.UTF8Encoding($false)))

Write-Host "Recreando $Container con la URL nueva..." -ForegroundColor Cyan
docker compose -f $composePath up -d

$healthy = $false
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Seconds 2
  try {
    $h = Invoke-WebRequest -Uri "http://localhost:$Port/healthz" -UseBasicParsing -TimeoutSec 5
    if ($h.StatusCode -eq 200) { $healthy = $true; break }
  } catch {}
}
if (-not $healthy) { Write-Warning "n8n local en el puerto $Port no respondió 200 todavía." }

Write-Host "Registrando webhook de Telegram en $Container..." -ForegroundColor Cyan
docker cp (Join-Path $PSScriptRoot 'set-telegram-webhook.js') "${Container}:/tmp/set-telegram-webhook.js" | Out-Null
docker exec -e NODE_PATH=/usr/local/lib/node_modules/n8n/node_modules $Container node /tmp/set-telegram-webhook.js

Write-Host "Listo. Instancia $Container en $url" -ForegroundColor Green
