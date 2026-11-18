param(
  [Parameter(Mandatory = $true)][string]$NombreNegocio,
  [Parameter(Mandatory = $true)][string]$DuenoChatId,
  [string]$HoraApertura = '14:00',
  [string]$HoraCierre = '22:00',
  [ValidateRange(5, 240)][int]$DuracionServicio = 30,
  [ValidateRange(1, 30)][int]$DiasReserva = 7,
  [string]$NombreServicio = 'Corte',
  [switch]$PurgeDemo,
  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$envPath = Join-Path $root '.env'
if (-not (Test-Path $envPath)) { throw "No existe $envPath" }
if ($DuenoChatId -notmatch '^\d+$') { throw 'DuenoChatId debe ser el id numérico del chat de Telegram.' }
if ($HoraApertura -notmatch '^\d{2}:\d{2}$' -or $HoraCierre -notmatch '^\d{2}:\d{2}$') { throw 'Las horas deben tener formato HH:mm.' }
$abre = [int]($HoraApertura.Split(':')[0]) * 60 + [int]($HoraApertura.Split(':')[1])
$cierra = [int]($HoraCierre.Split(':')[0]) * 60 + [int]($HoraCierre.Split(':')[1])
if ($cierra -le $abre) { throw 'HoraCierre debe ser mayor que HoraApertura.' }
if ($HoraApertura -ne '14:00' -or $HoraCierre -ne '22:00') {
  Write-Warning 'El teclado estático del MVP está fijado a 14:00–21:30. Si usas otro horario, actualiza el nodo "Enviar horarios" antes de operar.'
}

$values = [ordered]@{
  NOMBRE_NEGOCIO    = $NombreNegocio
  DUENO_CHAT_ID     = $DuenoChatId
  HORA_APERTURA     = $HoraApertura
  HORA_CIERRE       = $HoraCierre
  DURACION_SERVICIO = [string]$DuracionServicio
  DIAS_RESERVA      = [string]$DiasReserva
  NOMBRE_SERVICIO   = $NombreServicio
}

$content = Get-Content -LiteralPath $envPath -Raw -Encoding UTF8
foreach ($key in $values.Keys) {
  $value = $values[$key]
  if ($content -match "(?m)^$key=.*$") {
    $content = $content -replace "(?m)^$key=.*$", "$key=$value"
  } else {
    $content = $content.TrimEnd() + "`r`n$key=$value`r`n"
  }
}

Write-Host 'Configuración del negocio:' -ForegroundColor Cyan
$values.GetEnumerator() | ForEach-Object { Write-Host ("  {0}={1}" -f $_.Key, $_.Value) }

if ($DryRun) {
  Write-Host 'DryRun: no se modificó .env ni se reinició n8n.' -ForegroundColor Yellow
  exit 0
}

[System.IO.File]::WriteAllText($envPath, $content, (New-Object System.Text.UTF8Encoding($false)))
Write-Host 'Actualizando n8n con la nueva configuración...' -ForegroundColor Cyan
docker compose up -d

$healthy = $false
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Seconds 2
  try {
    $h = Invoke-WebRequest -Uri 'http://localhost:5678/healthz' -UseBasicParsing -TimeoutSec 5
    if ($h.StatusCode -eq 200) { $healthy = $true; break }
  } catch {}
}
if (-not $healthy) { Write-Warning 'n8n local no respondió 200 todavía. Revisa docker logs n8n.' }

try {
  docker cp (Join-Path $PSScriptRoot 'set-telegram-webhook.js') n8n:/tmp/set-telegram-webhook.js | Out-Null
  docker exec -e NODE_PATH=/usr/local/lib/node_modules/n8n/node_modules n8n node /tmp/set-telegram-webhook.js
} catch {
  Write-Warning 'No se pudo registrar el webhook. Ejecuta scripts/reconnect-tunnel.ps1 y vuelve a intentar.'
}

if ($PurgeDemo) {
  Write-Host 'Purgando data demo...' -ForegroundColor Cyan
  docker cp (Join-Path $PSScriptRoot 'purge-demo.js') n8n:/tmp/purge-demo.js | Out-Null
  docker exec -e NODE_PATH=/usr/local/lib/node_modules/n8n/node_modules n8n node /tmp/purge-demo.js
}

Write-Host ''
Write-Host 'Onboarding aplicado. Siguientes pasos:' -ForegroundColor Green
Write-Host '  1. Revisa la credencial de Telegram en n8n.'
Write-Host '  2. Envía /start al bot desde el chat del dueño y desde un chat de prueba.'
Write-Host '  3. Ejecuta scripts/run-smoke-tests.ps1.'
Write-Host '  4. Haz una reserva de prueba y verifica recordatorio, cierre y reseña.'
Write-Host '  5. Si no purgaste la demo, usa -PurgeDemo antes de operar con el cliente real.'
Write-Host ''
Write-Host 'Nota: esta configuración es por instancia (.env). Multi-negocio en BD queda para la fase 2.' -ForegroundColor Yellow
