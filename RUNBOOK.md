# RUNBOOK — Operación del MVP

Documento operativo para demo, onboarding, incidentes y primer cliente que paga.
El alcance funcional está en [`readme.md`](./readme.md) y las fases en [`ROADMAP.md`](./ROADMAP.md).

## 1. Estado de referencia

- n8n 2.46.6 en Docker, SQLite y `America/Lima`.
- Single-tenant: una instancia por negocio durante la validación (3–5 clientes).
- Nicho inicial: barbero o manicurista unipersonal, una silla y un servicio base.
- Horario soportado por el MVP: **14:00–22:00**; última franja 21:30.
- Workflows activos esperados: Bot Telegram, Agenda, Recordatorios de cita, Aviso de asistencia, Cierre del dia, Resumen diario, Segunda, Reactivacion, Seguimiento y Backup n8n.
- `Alertas de error` es `errorWorkflow`; no necesita estar activo.
- `n8n-backup` y `n8n-tunnel-watchdog` son tareas de Windows; actualmente **desactivadas**.
- Backup automático real: workflow **Backup n8n** a las 23:00, dentro de n8n.

## 2. Arranque local

```powershell
# 1. Docker Desktop debe estar abierto
docker start n8n
docker ps --filter "name=^/n8n$"

# 2. Salud local barbería
Invoke-WebRequest http://localhost:5678/healthz -UseBasicParsing

# 3. Delsya
docker compose -f .\instances\delsya\docker-compose.yml up -d
Invoke-WebRequest http://localhost:5679/healthz -UseBasicParsing
```

Smoke tests:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\run-smoke-tests.ps1 -Container n8n
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\run-smoke-tests.ps1 -Container n8n-delsya
```

Si no hay túnel o cambió la URL:

```powershell
# Barbería (no bloqueante)
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\reconnect-tunnel-async.ps1 `
  -Port 5678 -EnvPath .env -ComposeFile docker-compose.yml -Container n8n

# Delsya (no bloqueante)
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\reconnect-tunnel-async.ps1 `
  -Port 5679 -EnvPath instances/delsya/.env `
  -ComposeFile instances/delsya/docker-compose.yml -Container n8n-delsya
```

El wrapper devuelve `PID` y `LOG`; el proceso sigue en segundo plano. Consulta estado:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\instance-status.ps1 `
  -Port 5679 -EnvPath instances/delsya/.env -Container n8n-delsya
```

No uses `reconnect-tunnel.ps1` en primer plano: espera al túnel y a n8n y bloquea la sesión. El script síncrono queda para tareas programadas.

Verificar workflows activos:

```powershell
docker exec n8n n8n list:workflow --active=true
```

## 3. Demo comercial

Antes de la demo:

- [ ] Docker y n8n arriba; `/healthz` local 200.
- [ ] Túnel arriba y webhook registrado.
- [ ] Workflows activos.
- [ ] `/agenda → Métricas` con data demo (60 citas / 10 clientes).
- [ ] Teléfono B listo como cliente.
- [ ] Cita pasada para probar **Realizada → reseña**.
- [ ] Teclado de fechas con **🔴 Completo** en días sin disponibilidad. Para forzarlo: `seed-full-day.js` (limpiar con `--cleanup`).
- [ ] Mensaje de Segunda preparado para mostrar recompra/opt-out.
- [ ] Backup del día hecho (opcional, recomendable).

Después de la demo:

- [ ] Eliminar o marcar como `es_prueba` al cliente del Teléfono B.
- [ ] Borrar citas de demostración.
- [ ] Resetear `proximo_recordatorio`/`ultimo_servicio` si se modificaron.

> No mostrar el editor de n8n, la URL del túnel, credenciales ni la base de datos.

## 4. Onboarding de un cliente

Requisitos previos:

- Bot de Telegram propio del cliente (BotFather) y token.
- Credencial de Telegram creada en su instancia.
- Instancia/volumen y URL propios (VPS/dominio para cliente que paga).
- Backup externo configurado antes de operar.

Comando:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\onboarding.ps1 `
  -NombreNegocio "Nombre del negocio" `
  -DuenoChatId 123456789 `
  -HoraApertura "14:00" `
  -HoraCierre "22:00" `
  -DuracionServicio 30 `
  -DiasReserva 7 `
  -NombreServicio "Corte"
```

- `-DryRun`: muestra valores sin cambiar nada.
- `-PurgeDemo`: elimina la data demo al finalizar.
- El script actualiza `.env`, recrea n8n y re-registra el webhook.
- Revisa la credencial de Telegram y envía `/start` desde el chat del dueño.
- Ejecuta `scripts/run-smoke-tests.ps1`.
- Haz una reserva de prueba y recorre recordatorio → confirmación → cierre → reseña.

### Horario: limitación actual

El teclado de horarios es **estático 14:00–21:30**. `onboarding.ps1` acepta otras horas, pero avisa porque el teclado no las refleja. Si el primer cliente necesita otro horario:

1. Ajustar el nodo `Enviar horarios` en `workflows/agenda.json` a las franjas del negocio.
2. Sincronizar/publicar el workflow.
3. Probar reserva, horario ocupado y horario fuera de rango.
4. Alternativa de producto: generar el teclado desde la config (fase 2).

No vender un horario distinto como configurable hasta resolver esto.

## 5. Backup y restore

Backup automático:

- Workflow **Backup n8n**, 23:00.
- Guarda `database.sqlite` + `config` en `backups/n8n_yyyy-MM-dd_HH-mm-ss/`.
- Retención: 7 copias.
- Mismo disco: protege corrupción/borrado accidental, no fallo de disco.

Manual:

```powershell
# Barbería
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\backup-n8n.ps1 `
  -Container n8n -BackupRoot backups

# Delsya
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\backup-n8n.ps1 `
  -Container n8n-delsya -BackupRoot backups\delsya
```

Restore:

```powershell
# Barbería
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\restore-n8n.ps1 `
  -BackupDir .\backups\n8n_... -Container n8n

# Delsya
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\restore-n8n.ps1 `
  -BackupDir .\backups\delsya\n8n_... -Container n8n-delsya
```

Prioridad:

- Sin cliente que paga, el backup local es suficiente para demo.
- Antes del primer cliente que paga: copia a OneDrive/USB/otro disco o VPS y prueba un restore real.
- Un backup no probado no cuenta como backup.

## 6. Migración a VPS

Cuando exista VPS:

- [ ] Docker + Docker Compose en el VPS.
- [ ] Dominio/subdominio y Caddy/Let's Encrypt para HTTPS.
- [ ] Variables de `.env` (sin secretos en Git).
- [ ] Volumen `n8n_data` y `backups/`.
- [ ] Importar workflows y reasignar credencial de Telegram.
- [ ] Nuevo bot/token si es otro cliente.
- [ ] `set-telegram-webhook.js` con la URL del VPS.
- [ ] Smoke tests y prueba end-to-end.
- [ ] Backup fuera del VPS.

Mientras no haya VPS: Quick Tunnel es solo para demo/piloto, no para un cliente que paga.

## 7. Multi-instancia (3–5 clientes)

Cada cliente necesita:

- bot y token propios;
- credencial de Telegram propia;
- URL estable propia (VPS/dominio o named tunnel);
- `.env`, contenedor y volumen propios;
- data demo purgada o instancia demo separada;
- onboarding, smoke tests y prueba end-to-end;
- backup externo y restore probado.

`onboarding.ps1` configura una instancia, pero **no crea bots ni credenciales**. Ese paso es manual y forma parte del checklist de instalación.

### Instancia Delsya (demo local)

- n8n: `http://localhost:5679`
- contenedor: `n8n-delsya`
- compose: `instances/delsya/docker-compose.yml`
- config: `instances/delsya/.env`
- bot: `@Sublian2Bot`
- servicio: `Cejas`, 10:00–22:00, 30 min
- seed: `scripts/seed-delsya.js` (`--clientes 20 --citas 120 --resenas 20`)
- smoke tests: `-Container n8n-delsya`

Multi-negocio en una sola instancia (`negocio_id`, config en BD) es fase 5; no es requisito para la primera venta.

## 8. Incidentes

### El bot no responde

```powershell
docker ps --filter "name=^/n8n$" --filter "name=^/n8n-delsya$"
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\instance-status.ps1 -Container n8n -Port 5678 -EnvPath .env
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\instance-status.ps1 -Container n8n-delsya -Port 5679 -EnvPath instances/delsya/.env
docker logs --tail 50 n8n
docker logs --tail 50 n8n-delsya
```

Reconectar la instancia afectada con el wrapper async:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\reconnect-tunnel-async.ps1 `
  -Port 5679 -EnvPath instances/delsya/.env `
  -ComposeFile instances/delsya/docker-compose.yml -Container n8n-delsya
```

### El túnel cambió o se cayó

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\reconnect-tunnel-async.ps1 `
  -Port 5679 -EnvPath instances/delsya/.env `
  -ComposeFile instances/delsya/docker-compose.yml -Container n8n-delsya
```

Luego verifica el webhook:

```powershell
docker cp scripts\set-telegram-webhook.js n8n:/tmp/set-telegram-webhook.js
docker exec -e NODE_PATH=/usr/local/lib/node_modules/n8n/node_modules n8n node /tmp/set-telegram-webhook.js
```

### Un workflow no responde

```powershell
docker exec n8n n8n list:workflow --active=true
```

Si está inactivo, actívalo desde n8n. Si editaste nodos/conexiones directo en la BD, sincroniza `workflow_entity` + `workflow_history` y reinicia.

### Base de datos dañada

1. Detener n8n.
2. Restaurar el backup más reciente con `restore-n8n.ps1`.
3. Iniciar n8n.
4. Verificar workflows, webhook y smoke tests.
5. Revisar que el túnel/URL sea el correcto.

## 9. Checklist del primer cliente que paga

- [ ] VPS + dominio/HTTPS o URL estable equivalente.
- [ ] Bot y credencial propios del cliente.
- [ ] Data demo purgada o instancia demo separada.
- [ ] Backup fuera del disco + restore probado.
- [ ] Onboarding ejecutado y verificado.
- [ ] Smoke tests en verde.
- [ ] Prueba end-to-end completa.
- [ ] Horario del cliente coincide con el teclado o fue ajustado.
- [ ] Documento de entrega: bot, comandos, `/agenda`, soporte y alcance.
