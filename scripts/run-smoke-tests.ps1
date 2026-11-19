param(
  [string]$Container = 'n8n'
)

$ErrorActionPreference = 'Stop'

$script = Join-Path $PSScriptRoot 'smoke-tests.js'

if (-not (docker ps --filter "name=^/$Container$" --format '{{.Names}}' 2>$null)) {
  throw "El contenedor $Container no está corriendo. Inicia Docker Desktop y el contenedor."
}

docker cp $script "${Container}:/tmp/smoke-tests.js" | Out-Null
docker exec -e NODE_PATH=/usr/local/lib/node_modules/n8n/node_modules $Container node /tmp/smoke-tests.js
exit $LASTEXITCODE
