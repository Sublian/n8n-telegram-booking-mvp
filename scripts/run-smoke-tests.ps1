$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$script = Join-Path $PSScriptRoot 'smoke-tests.js'

if (-not (docker ps --filter 'name=^/n8n$' --format '{{.Names}}' 2>$null)) {
  throw 'n8n no está corriendo. Inicia Docker Desktop y el contenedor n8n.'
}

docker cp $script n8n:/tmp/smoke-tests.js | Out-Null
docker exec -e NODE_PATH=/usr/local/lib/node_modules/n8n/node_modules n8n node /tmp/smoke-tests.js
exit $LASTEXITCODE
