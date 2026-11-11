# Recordatorios para peluquería — n8n + Telegram

Automatización que recuerda a cada cliente su próximo servicio, deja trazabilidad de cada envío y notifica al dueño del negocio. Corre en Docker, en local, y puede probarse "como productiva" con un túnel de Cloudflare.

## Meta

Reducir el olvido de citas y aumentar la recompra: que cada cliente reciba un recordatorio oportuno por Telegram, que el negocio sepa qué se envió y a quién, y que la automatización evolucione hacia una conversación real (respuesta del cliente → cita agendada).

## Alcance

**Incluido en esta etapa**

- n8n en Docker con volumen persistente y zona horaria `America/Lima`.
- Data Tables `clientes`, `envios` y `config`.
- Workflow diario: selecciona clientes vencidos, valida, envía por Telegram, registra el envío, actualiza la próxima fecha y envía un resumen al dueño.
- Opt-out (`acepta_recordatorios`) y validaciones de datos.
- Prueba local del webhook de Telegram mediante túnel de Cloudflare.

**Fuera de alcance por ahora**

- Recibir y procesar la respuesta del cliente ("SI", botones, horarios): fase 2.
- Agenda real, disponibilidad y doble reserva: fase 3.
- Campañas de reactivación, cumpleaños, reseñas: fase 4.
- WhatsApp, VPS 24/7 y analítica: fases 5 y 6.

El detalle y el orden están en [`ROADMAP.md`](./ROADMAP.md).

## Estado actual

- Fase 1 completada: envío, filtro por fecha, actualización y resumen.
- Fase 1.5 cerrada: trazabilidad, opt-out, validaciones, reintentos, log de errores, alerta al dueño, resumen, Error Workflow y configuración por variables de entorno.
- Fase 2 cerrada: auto-registro, CTA con botones, intención persistida, respuesta al cliente, respuestas tardías y seguimiento de no respuesta.
- Fase 3 iniciada: reserva por botones (Sí → fecha → hora), tabla `citas`, confirmación automática y rechazo del dueño. Pendiente: cierre diario y realizada/no asistió.
- Recordatorios de cita 24 h / 2 h activos (cada 15 min, con flags anti-duplicado y botones **Sí asistiré / Reprogramar / Cancelar**).
- Cierre diario 22:15 con Realizada / No asistió activo.
- Comando `/agenda` con menú **Hoy / Semana** y watchdog local del túnel para la demo sin VPS.
- Cancelar/reprogramar desde el aviso de 24 h y desde el comando del cliente (`/consulta`, `/micita`, `/start`).
- Datos demo con nombres presentables, agenda fresca de hoy/mañana y watchdog local del túnel.
- Validación de una sola cita activa por cliente, evaluada al pulsar Agendar/Nueva cita; el botón se oculta cuando ya hay cita.
- `/consulta` muestra estadísticas del cliente y `/ayuda` lista solo comandos de cliente.
- Aviso de asistencia a la hora de la cita y opciones **Pendientes / Métricas** en `/agenda`.
- El teclado de horarios es estático 14:00–21:30 con 🟢 libre y 🔴 ocupado/vencido.
- Post-servicio: el cliente califica 1–5 tras una cita realizada; promedio en Métricas.
- Agenda demo de 60 citas en 3 meses (oct–dic 2026) con 10 clientes demo; ver `scripts/seed-mvp.js`.
- Reactivación 60/90 días: mensaje con **Agendar / Más tarde / No por ahora / No recibir más** y registro en `envios` (workflow "Reactivacion"; activar al lanzar).
- "Más tarde" deja un seguimiento a 7 días; la **Segunda** escribe al cliente y resume al dueño ese día (activar al lanzar).
- **No recibir más** pone `acepta_recordatorios = false` y detiene Segunda/Reactivación sin borrar al cliente.
- Los recordatorios 24 h / 2 h incluyen **Sí asistiré**; el bot registra la confirmación en `conversaciones` y avisa al dueño.
- `/agenda` incluye **Mes**: resumen del mes actual y detalle de citas por día.
- `/agenda → Historial`: solo meses del año con datos; al elegir uno muestra el mes completo.
- Backup automático diario dentro de n8n a las 23:00 (base + config, retención 7).
- Pendiente: cumpleaños, watchdog avanzado del webhook y producción/WhatsApp.

## Arquitectura

```text
Docker (n8n 2.46)
  └── volumen n8n_data
        ├── workflows
        ├── credenciales (token de Telegram cifrado)
        └── Data Tables
              ├── clientes
              ├── envios
              └── config

Flujo diario
  Schedule Trigger (09:00 America/Lima)
    → Get clientes activos
    → Code: normaliza fechas + valida + filtra vencidos
    → Telegram: Send Message (retry 3 intentos)
        ├── éxito → Insert envío (log) → Update cliente por id
        └── error → Insert error (log) → Alertar al dueño
    → también procesa proximo_recordatorio (Más tarde 7 días / No por ahora 7 días)
    → Code: resumen (solo envíos exitosos)
    → Telegram: resumen al dueño

Bot Telegram
  Telegram Trigger (message + callback_query)
    ├── mensaje → Code: extrae chat_id y nombre
    │             → Data table: busca cliente por chat_id
    │                 ├── nuevo  → upsert + bienvenida
    │                 └── existe → si escribe una intención, recuerda usar los botones
    ├── /agenda (dueño) → menú Hoy / Semana / Pendientes / Métricas
    ├── /consulta, /micita o /start (cliente)
    │     → Mi próxima cita + estadísticas [Reprogramar / Cancelar / Nueva cita]
    │     → o "No tienes cita" [Agendar]
    ├── /ayuda (cliente) → solo comandos de cliente (no muestra /agenda)
    └── callback → answerCallbackQuery
                  → Code: parsea acción e id del cliente
                  → Data table: actualiza proximo_recordatorio
                  → Data table: registra en conversaciones (con estado)
                  → Telegram: responde al cliente
                  → Telegram: notifica al dueño
                  → edita el mensaje para quitar los botones

Alertas de error
  Error Trigger → Telegram al dueño

Resumen diario
  Schedule Trigger (09:10 America/Lima)
    → Get envios + Get conversaciones
    → Code: enviados, errores y solicitudes pendientes
    → Telegram al dueño

Seguimiento
  Schedule Trigger (10:00 America/Lima)
    → Get envios + Get conversaciones
    → Code: recordatorios con más de 48 h sin respuesta
    → conversaciones (accion = sin_respuesta, estado = seguimiento)
    → Telegram al dueño

Agenda (invocada por Bot Telegram)
  Sí → fechas (próximos 7 días) → horarios (14:00–21:30)
    → valida disponibilidad → crea cita confirmada
    → avisa al dueño (Rechazar) → confirma al cliente
    → si el dueño rechaza: cancela y el cliente elige otro horario
    → /agenda Hoy / Semana / Pendientes / Métricas → lista de citas al dueño
    → al marcar Realizada: pide calificación 1–5 al cliente y guarda en resenas

Recordatorios de cita
  Cada 15 minutos
    → Get citas confirmadas
    → Code: envía 24 h antes y 2 h antes, sin duplicar
    → Telegram al cliente → registro en envios y flags en citas

Cierre del dia
  Cada día 22:15 America/Lima
    → Get citas de hoy confirmadas
    → Telegram al dueño: ¿Se realizó? [Realizada] [No asistió]
    → Realizada actualiza ultimo_servicio y proximo_recordatorio del cliente

Aviso de asistencia
  Cada 10 minutos
    → Get citas de hoy confirmadas sin aviso
    → si la cita ya comenzó (0–30 min): Telegram al dueño
      [Realizada] [No asistió]

Reactivacion
  Cada día 10:30 America/Lima
    → Get clientes + citas + envios
    → Code: 60/90 días sin servicio, sin cita futura y sin envío en el ciclo
    → Telegram al cliente [Agendar] [Más tarde] [No por ahora] [No recibir más]
    → registro en envios (reactivacion_60 / reactivacion_90)
    → resumen al dueño
```

## Modelo de datos

### `clientes`

| Columna | Tipo | Uso |
|---|---|---|
| `nombre` | string | Nombre para el mensaje |
| `chat_id` | string | ID de Telegram del cliente |
| `telefono` | string | Contacto alterno |
| `activo` | boolean | Cliente habilitado |
| `acepta_recordatorios` | boolean | Opt-out |
| `es_prueba` | boolean | Separar pruebas de clientes reales |
| `frecuencia_dias` | number | Cada cuántos días repetir el servicio |
| `ultimo_servicio` | date | Fecha del último servicio |
| `proximo_recordatorio` | date | Fecha en que debe enviarse |
| `ultimo_recordatorio` | date | Última vez que se le escribió |

### `envios`

`cliente_id`, `nombre`, `chat_id`, `tipo`, `canal`, `estado`, `mensaje_id`, `error`, `execution_id`, `enviado_at`.

Los tipos de envío incluyen `recordatorio`, `cita_24h`, `cita_2h`, `reactivacion_60` y `reactivacion_90`.

Se escribe una fila por intento: `estado = ok` en la rama de éxito y `estado = error` en la rama de error del nodo Telegram.

### `config`

Pares `clave` / `valor`. Reservada para configuración futura. Hoy el dueño y el nombre del negocio se leen de `DUENO_CHAT_ID` y `NOMBRE_NEGOCIO` en `.env`.

### `conversaciones`

`chat_id`, `cliente_id`, `nombre`, `accion` (`si`, `luego`, `no`, `baja`, `cliente_ok`, `sin_respuesta`), `estado` (`pendiente` para "Sí", `informativo` para el resto, `confirmado` al confirmar asistencia, `baja` al pedir no recibir más, `seguimiento` para recordatorios sin respuesta, `agendada` al completar la reserva), `mensaje_id`, `created_at`. Registra la respuesta del cliente y permite dar seguimiento a las solicitudes y a los recordatorios sin contestar.

### `citas`

`cliente_id`, `chat_id`, `nombre`, `fecha` (`yyyy-MM-dd`), `hora_inicio` (`HH:mm`), `hora_fin`, `duracion_min`, `servicio`, `estado` (`confirmada`, `cancelada`, `realizada`, `no_asistio`), `origen`, `created_at`, `recordatorio_24h`, `recordatorio_2h`, `aviso_asistencia`. El flujo de agenda crea citas de 30 min entre las 14:00 y las 21:30; los flags evitan repetir recordatorios y avisos de asistencia.

### `resenas`

`cita_id`, `cliente_id`, `chat_id`, `nombre`, `calificacion` (1–5), `created_at`. Se llena cuando el cliente responde al pedido de calificación después de una cita realizada. `/agenda → Métricas` muestra el promedio de los últimos 7 días.

> Las columnas de fecha son de tipo `date`. n8n guarda un timestamp (medianoche de Lima expresada en UTC, por eso se ve `...T05:00:00.000Z`). El flujo las normaliza a `yyyy-MM-dd` para comparar.

## Requisitos

- Docker Desktop.
- Bot de Telegram creado con BotFather y su token.
- Opcional para probar el webhook: `cloudflared`.

## Puesta en marcha

```powershell
docker compose up -d
docker logs -f n8n
```

Abrir `http://localhost:5678` y crear la cuenta local si es la primera vez.

Variables relevantes del `.env`:

```env
N8N_PUBLIC_URL=https://tu-tunel.trycloudflare.com/
N8N_PROXY_HOPS=1

DUENO_CHAT_ID=000000000
NOMBRE_NEGOCIO=Barbería Sublian

HORA_APERTURA=14:00
HORA_CIERRE=22:00
DURACION_SERVICIO=30
DIAS_RESERVA=7
ANTICIPACION_MIN=60
NOMBRE_SERVICIO=Corte
```

Si no usas túnel, deja `N8N_PUBLIC_URL` vacía para que n8n use `http://localhost:5678/`.

### Configuración del negocio

`DUENO_CHAT_ID` y `NOMBRE_NEGOCIO` viven en `.env`, se pasan al contenedor desde `docker-compose.yml` y los workflows los leen con `$env`. n8n bloquea `$env` por defecto, por eso el compose define `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`. Si cambias los valores, ejecuta:

```powershell
docker compose up -d
```

La tabla `config` queda reservada para futuras opciones (horarios, plantillas, etc.).

### Credencial de Telegram

1. n8n → **Credentials → Create credential → Telegram API**.
2. Pegar el token de BotFather.
3. Guardar. El token nunca va en nodos ni en el repositorio.

### Data Tables y workflow

Las tablas y los workflows viven dentro del volumen de n8n, no en Git. En una instalación nueva hay que crearlos o restaurar el volumen. Ver "Portabilidad y backup".

## Túnel de Cloudflare (probar en local como productivo)

Telegram exige una URL **HTTPS pública** para entregar mensajes por webhook. `localhost` no le sirve. El túnel rápido de Cloudflare resuelve esto sin dominio ni cuenta.

### Instalar

```powershell
winget install --id Cloudflare.cloudflared
cloudflared --version
```

### Levantar el túnel

```powershell
cloudflared tunnel --url http://localhost:5678
```

La consola muestra una URL parecida a:

```text
https://gmc-come-delivery-surf.trycloudflare.com
```

### Apuntar n8n a esa URL

Editar `.env`:

```env
N8N_PUBLIC_URL=https://gmc-come-delivery-surf.trycloudflare.com/
N8N_PROXY_HOPS=1
```

Aplicar el cambio (recrea el contenedor para tomar el nuevo valor):

```powershell
docker compose up -d
```

Verificar que n8n arrancó con la URL pública:

```powershell
docker logs n8n --tail 30
```

Debe aparecer:

```text
Editor is now accessible via:
https://gmc-come-delivery-surf.trycloudflare.com
```

Verificar el túnel desde fuera:

```powershell
Invoke-WebRequest https://gmc-come-delivery-surf.trycloudflare.com/healthz -UseBasicParsing
```

Debe responder `200`.

### Probar el webhook de Telegram

1. Abrir el workflow con **Telegram Trigger**.
2. Pulsar **Execute workflow** (modo prueba) o **Publish** (modo producción).
3. Escribir `/start` al bot y confirmar que llega el evento.

> Un bot de Telegram admite **un solo webhook**. Si ejecutas una prueba, esa URL reemplaza a la de producción hasta que vuelvas a publicar.

### Detener el túnel

`Ctrl+C` en la terminal de `cloudflared`.

Al detenerlo, su URL deja de existir. Si el bot tenía un webhook registrado, conviene limpiarlo:

```text
https://api.telegram.org/bot<TU_TOKEN>/deleteWebhook?drop_pending_updates=true
```

Para ver qué webhook tiene registrado el bot:

```text
https://api.telegram.org/bot<TU_TOKEN>/getWebhookInfo
```

### Reconexión automática (recomendado)

Si el túnel se cae o cambia la URL:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\reconnect-tunnel.ps1
```

El script detiene `cloudflared`, levanta uno nuevo, actualiza `.env`, recrea n8n y re-registra el webhook de Telegram. Usa la ruta completa del ejecutable, así que no necesitas `cloudflared` en el PATH.

### Vigilancia automática (demo sin VPS)

`scripts/tunnel-watchdog.ps1` revisa `/healthz`; si el túnel está caído, ejecuta `reconnect-tunnel.ps1` solo (crea túnel nuevo, actualiza `.env` y re-registra el webhook). Ya está programado como tarea de Windows **`n8n-tunnel-watchdog` cada 5 minutos**:

```powershell
Get-ScheduledTask -TaskName 'n8n-tunnel-watchdog' | Format-List TaskName,State
Get-ScheduledTaskInfo -TaskName 'n8n-tunnel-watchdog' | Format-List LastRunTime,LastTaskResult,NextRunTime
```

Así una demo local sobrevive a la caída del quick tunnel. Para producción sigue siendo mejor un VPS o un named tunnel con dominio.

> Si `cloudflared` no se reconoce en PowerShell, usa la ruta completa:
> `& "C:\Program Files (x86)\cloudflared\cloudflared.exe" tunnel --url http://localhost:5678`

### Reiniciar el túnel y el flujo (manual)

Cada vez que se reinicia un túnel rápido, **la URL cambia**. Repetir:

1. `cloudflared tunnel --url http://localhost:5678`
2. Actualizar `N8N_PUBLIC_URL` en `.env` con la URL nueva.
3. `docker compose up -d`
4. Volver a publicar el workflow del Telegram Trigger (**Unpublish → Publish**, o desactivar y activar).
5. Verificar que Telegram apunte a la URL nueva:

```text
https://api.telegram.org/bot<TU_TOKEN>/getWebhookInfo
```

Debe mostrar la URL con el túnel actual y `pending_update_count: 0`. Si sigue con la URL vieja, vuelve a publicar el workflow para forzar el `setWebhook`.

> El quick tunnel **no tiene garantía de uptime**: puede caerse sin que lo reinicies. Si `getWebhookInfo` muestra `Wrong response from the webhook: 530` o `pending_update_count > 0`, el túnel está caído. Reinícialo, actualiza `.env`, recrea n8n y republica.

### Túnel estable (cuando ya no sea una prueba)

El túnel rápido no sirve para producción porque cambia de URL. Para una URL fija hace falta un dominio administrado por Cloudflare:

```powershell
cloudflared tunnel login
cloudflared tunnel create n8n-local
cloudflared tunnel route dns n8n-local n8n.midominio.com
```

Crear `%USERPROFILE%\.cloudflared\config.yml`:

```yaml
tunnel: <TUNNEL_ID>
credentials-file: C:\Users\<usuario>\.cloudflared\<TUNNEL_ID>.json
ingress:
  - hostname: n8n.midominio.com
    service: http://localhost:5678
  - service: http_status:404
```

Ejecutar:

```powershell
cloudflared tunnel run n8n-local
```

Y fijar en `.env`:

```env
N8N_PUBLIC_URL=https://n8n.midominio.com/
```

Con URL estable ya se puede publicar el Telegram Trigger de forma permanente.

### Cuándo necesitas el túnel

- **Sí:** workflows con `Telegram Trigger` (recibir mensajes o botones).
- **No:** el workflow de recordatorios por `Schedule Trigger`, que solo envía. Funciona sin túnel.

## Cómo probar el flujo

Casos preparados (fecha de referencia 2026-11-04):

| id | Caso | Esperado |
|---|---|---|
| 1, 2 | Sin frecuencia | Omitido |
| 3 | Vencido 30 días | Envía, próximo +30 |
| 4 | Vence hoy 21 días | Envía, próximo +21 |
| 5 | Ya enviado hoy | Omitido |
| 6 | Opt-out | Omitido |
| 7 | Frecuencia 0 | Omitido |
| 8 | Sin `chat_id` | Omitido |
| 9 | `chat_id` inválido (`123456`) | Falla, se registra en `envios` y alerta al dueño |

Resultado esperado: 2 mensajes, 2 filas `ok` en `envios`, 1 fila `error` y un resumen al dueño con solo los 2 enviados.

### Probar alertas y resumen diario

- **Alertas de error:** abre el workflow y pulsa **Execute workflow**. En modo manual, el Error Trigger devuelve un ejemplo y debe llegarte la alerta al dueño.
- **Resumen diario:** abre el workflow y pulsa **Execute workflow**. Debe leer `envios` y `conversaciones` y enviar el resumen. Después pulsa **Publish** para que corra todos los días a las 09:10.
- **Seguimiento:** abre el workflow y pulsa **Execute workflow**. Solo marca recordatorios con más de 48 h sin respuesta. Para probarlo, ajusta temporalmente el `enviado_at` de una fila en `envios` a más de 48 h atrás; luego revisa `conversaciones` (`accion = sin_respuesta`) y el aviso al dueño. Después pulsa **Publish** para que corra a las 10:00.

### Probar la agenda

1. Ejecuta **"Segunda"** con un cliente vencido y pulsa **"Sí, agendar"** en Telegram.
2. Elige una de las fechas (o escríbela como `2026-11-07` o `07/11`). El teclado mostrará **solo las franjas libres**; si no queda ninguna, pedirá elegir otro día.
3. Al elegir una franja libre, se crea la cita en `citas`, el mensaje del recordatorio pierde los botones y el dueño recibe el aviso con **Rechazar**. Si la franja se ocupó entre el teclado y el clic, se responde "ocupado" y se refresca el teclado.
4. Pulsa **Rechazar** desde el chat del dueño: la cita pasa a `cancelada` y el cliente recibe nuevas fechas para elegir otro horario.

### Agenda demo de la semana

`scripts/seed-demo-week.js` crea **23 citas** de hoy a +7 días con 5 clientes (Ana Torres, Carlos Ruiz, María López, Diego Salazar y Lucía Ramos), distribuidas entre 14:00 y 21:30.

- Solo reemplaza las citas con `origen = test`.
- No toca tus citas reales (`origen = telegram`) ni las reseñas.
- Sirve para ver `/agenda → Semana` llena y probar Pendientes, Aviso de asistencia y Métricas.

Se ejecuta dentro del contenedor:

```powershell
docker cp scripts/seed-demo-week.js n8n:/tmp/seed-demo-week.js
docker exec n8n node /tmp/seed-demo-week.js
```

### Reactivación 60/90

`scripts/seed-reactivacion.js` crea (o actualiza) un cliente demo **Luis Demo** con tu chat y un último servicio hace 70 días. Para probar la etapa de 90 días, pásale `100` como argumento.

```powershell
docker cp scripts/seed-reactivacion.js n8n:/tmp/seed-reactivacion.js
docker exec n8n node /tmp/seed-reactivacion.js
```

Importa el workflow y ábrelo en la UI:

```powershell
docker cp workflows/reactivacion.json n8n:/tmp/reactivacion.json
docker exec n8n n8n import:workflow --input=/tmp/reactivacion.json
```

En n8n abre **"Reactivacion"** y pulsa **Test workflow**. El comando `n8n execute` de la CLI no puede iniciar un **Schedule Trigger**; usa el botón de la UI o activa el workflow para que corra a las 10:30.

- Debe llegar: "Hola Luis, han pasado 2 meses desde tu último corte. ¿Te agendamos una cita?" con **Agendar**.
- Al pulsar **Agendar** sigue el flujo normal de fechas → horarios → cita.
- El envío queda en `envios` con `tipo = reactivacion_60` (o `reactivacion_90`).
- Si el cliente vuelve a tener un servicio, el siguiente ciclo se calcula desde el nuevo `ultimo_servicio`.
- No se envía si el cliente tiene una cita futura, si es de prueba (`test-`) o si no acepta recordatorios.

### Seguimiento de "Más tarde"

Cuando el cliente pulsa **Más tarde**, el bot guarda `proximo_recordatorio = hoy + 7` y avisa al dueño. El workflow **"Segunda"** (09:00) lee ese campo, escribe al cliente y manda el resumen al dueño.

Para probarlo ya mismo, deja el demo con `proximo_recordatorio = hoy`:

```powershell
docker cp scripts/seed-seguimiento.js n8n:/tmp/seed-seguimiento.js
docker exec n8n node /tmp/seed-seguimiento.js
```

Luego abre **"Segunda"** en n8n y pulsa **Test workflow** (o actívala para que corra a las 09:00):

- El cliente recibe: "Hola Luis Demo, te escribimos de Barbería Sublian. ¿Quieres agendar tu próxima cita?" con **Sí, agendar / Más tarde / No por ahora / No recibir más**.
- El dueño recibe el resumen: "Recordatorios enviados (fecha). Total: 1 - Luis Demo".
- El envío queda en `envios` con `tipo = recordatorio`.

### Backups e idempotencia

**Backups**

El workflow **"Backup n8n"** corre a las 23:00 dentro del contenedor. Crea `backups/n8n_yyyy-MM-dd_HH-mm-ss/` con `database.sqlite` (`VACUUM INTO`) y `config` (clave de credenciales cifradas), y conserva los últimos 7. No depende de que la sesión de Windows esté desbloqueada.

El respaldo manual sigue disponible:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\backup-n8n.ps1
```

Restaurar:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\restore-n8n.ps1 -BackupDir .\backups\n8n_...
```

Tarea de Windows opcional (se deja desactivada porque el workflow ya cubre el backup):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-backup-task.ps1
```

`backups/` está en `.gitignore`; no lo subas al repo. El contenedor lo monta en `/backups` y el script `scripts/backup-container.js` se monta como solo lectura.

**Idempotencia y doble reserva**

- Índice único `ux_envios_cliente_tipo_dia` en `envios(cliente_id, tipo, date(enviado_at))` para `reactivacion_60/90`, `recordatorio`, `cita_24h` y `cita_2h`.
- Índice único parcial `ux_citas_franja_confirmada` en `citas(fecha, hora_inicio)` para `estado='confirmada'`; bloquea dos citas confirmadas en la misma franja.
- `Crear cita` usa salida de error: si dos clientes confirman a la vez, el segundo recibe “ese horario se ocupó” y se refresca el teclado.
- Migraciones: `scripts/migrate-idempotencia.js` y `scripts/migrate-citas-unica.js`.

### Probar recordatorios de cita

El workflow **"Recordatorios de cita"** corre cada 15 minutos y envía:

- **24 h antes** de la cita.
- **2 h antes** de la cita.

Ambos avisos incluyen **Sí asistiré / Reprogramar / Cancelar**. "Sí asistiré" registra `conversaciones` (`accion = cliente_ok`, `estado = confirmado`) y avisa al dueño; no mueve `proximo_recordatorio`.

Para probarlo ahora:

1. Publica el workflow.
2. Ejecútalo manualmente.
3. Debe enviar el aviso de 24 h para la cita del 2026-11-07 15:30 y el de 2 h para la cita de prueba "Test recordatorio 2h".
4. Revisa `citas`: `recordatorio_24h` y `recordatorio_2h` pasan a `true`.
5. Revisa `envios`: aparecen filas con `tipo = cita_24h` y `tipo = cita_2h`.
6. Si lo ejecutas de nuevo, no debe duplicar.

### Probar cierre del día

1. Publica **"Cierre del dia"**.
2. Ejecútalo manualmente: debe enviarte un mensaje por cada cita de hoy con **Realizada / No asistió**.
3. Pulsa **Realizada**: la cita pasa a `realizada`, el cliente actualiza `ultimo_servicio` y `proximo_recordatorio`, y los botones desaparecen.
4. Si pulsas **No asistió**, la cita queda en `no_asistio` y se avisa al dueño.

Hay una cita de prueba **"Test cierre"** para hoy a las 15:00 para validarlo.

### Probar /agenda

1. Publica **"Bot Telegram"** y **"Agenda"**.
2. Desde el chat del dueño envía `/agenda`.
3. Debe aparecer el menú con **Hoy / Semana**.
4. **Hoy** lista las citas del día; **Semana** agrupa las de los próximos 7 días. Las citas canceladas no se muestran.
5. **Pendientes** envía las citas de hoy aún confirmadas con botones **Realizada / No asistió**.
6. **Métricas** muestra los últimos 7 días: realizadas, no asistió, canceladas, tasa de no-show y citas confirmadas de los próximos 7 días.

### Probar aviso de asistencia

1. Publica **"Aviso de asistencia"**.
2. Cuando una cita de hoy cumpla su hora (o hasta 30 min después), el dueño recibe "¿Llegó ...?" con **Realizada / No asistió**.
3. Al marcar, la cita se actualiza y el cierre de 22:15 ya no la vuelve a preguntar.
4. Si nadie la marca, el cierre diario sigue funcionando como respaldo.

### Probar reseñas

1. Publica **"Agenda"** y **"Bot Telegram"**.
2. En `/agenda → Pendientes`, marca la cita real de hoy 17:00 como **Realizada**.
3. El cliente (tu chat) recibe una pregunta con botones **1–5**.
4. Pulsa una calificación.
5. `/agenda → Métricas` muestra la **calificación promedio** de los últimos 7 días.
6. Las citas de prueba no piden reseña.

### Probar cancelar / reprogramar

1. Ejecuta **"Recordatorios de cita"** manualmente (dejé la cita real con `recordatorio_24h = 0`).
2. Debe llegar el aviso de 24 h con botones **Reprogramar / Cancelar**.
3. **Cancelar:** la cita pasa a `cancelada`, el cliente recibe el aviso y el dueño también.
4. **Reprogramar:** la cita actual se cancela, el cliente recibe las fechas y al elegir una nueva se crea otra cita.

### Probar /consulta del cliente

1. Publica **"Bot Telegram"**.
2. Desde el chat del cliente envía `/consulta`, `/micita` o `/start`.
3. Si tiene cita: verá fecha, hora, negocio y servicio, más sus estadísticas (última visita, servicios realizados, canceladas, no asistió, frecuencia y cliente desde), con **Reprogramar / Cancelar**. El botón "Nueva cita" se oculta para evitar una segunda reserva.
4. Si no tiene cita: verá "No tienes una cita agendada" con **Agendar**.
5. Si pulsa un botón viejo de "Nueva cita" teniendo una cita activa, el bot responde de inmediato que ya tiene una cita y no muestra fechas.
5. `/ayuda` lista solo los comandos de cliente: `/consulta`, `/micita`, `/start` y `/ayuda`. El comando de dueño `/agenda` no se muestra.

## Agregar un cliente nuevo (tercero)

Telegram no permite que un bot escriba primero: la persona debe iniciar la conversación.

1. La persona abre el bot (`@SublianBot` en este entorno) y envía `/start` o cualquier primer mensaje.
2. El workflow **"Bot Telegram"** toma `chat.id` y el nombre, y hace **upsert** en `clientes` por `chat_id`:
   - `activo = true`
   - `acepta_recordatorios = true`
   - `es_prueba = false`
   - `frecuencia_dias`, `proximo_recordatorio` y `ultimo_recordatorio` quedan en null hasta que el salón registre el primer servicio.
3. El cliente recibe una respuesta de bienvenida.
4. El workflow debe estar **publicado** y el túnel activo para recibir el `/start`.

Si la persona ya existía, **no se repite la bienvenida** ni se sobrescriben sus datos. El bot solo responde con una indicación de usar los botones si el mensaje parece una intención ("sí", "no", "luego", "más tarde").

## Botones de respuesta

La **Segunda** y **Reactivacion** incluyen cuatro botones inline. El `callback_data` lleva la acción y el `id` de la fila del cliente (`si:3`, `luego:3`, `no:3`, `baja:3`), para actualizar solo a ese cliente aunque dos personas compartan `chat_id` en pruebas.

| Acción | Efecto |
|---|---|
| Sí, agendar | Inicia la reserva: muestra los próximos 7 días, luego las franjas de 30 min, crea la cita confirmada y avisa al dueño. |
| Más tarde | Reprograma `proximo_recordatorio` +7 días. |
| No por ahora | Reprograma `proximo_recordatorio` +7 días. **No se da de baja ni se elimina al cliente.** |
| No recibir más | Pone `acepta_recordatorios = false`; deja de enviar Segunda/Reactivación sin borrar al cliente. |

Los recordatorios de cita 24 h / 2 h incluyen **Sí asistiré** (`cliente_ok:<cita_id>`) y **Reprogramar / Cancelar**. Al confirmar, el bot registra `conversaciones` con `accion = cliente_ok`, `estado = confirmado` y avisa al dueño; no modifica `proximo_recordatorio`.

El bot responde al cliente según la acción, registra la respuesta en `conversaciones`, notifica al dueño y **edita el mensaje original para quitar los botones**. Los mensajes al cliente no llevan la atribución "This message was sent automatically with n8n".

Si la respuesta llega después de 48 h, la notificación al dueño se marca como `(respuesta tardía)`. Si el cliente no responde, el workflow **"Seguimiento"** marca el recordatorio como `sin_respuesta` después de 48 h y avisa al dueño.

## Troubleshooting

- **`bad webhook: An HTTPS URL must be provided`**: estás usando `localhost`. Levanta el túnel y actualiza `N8N_PUBLIC_URL`.
- **`409 Conflict: can't use getUpdates while webhook is active`**: el bot tiene webhook. Usa el trigger o ejecuta `deleteWebhook`.
- **El trigger dispara una sola vez**: en modo prueba escucha una sola petición. Publica el workflow para producción.
- **Las fechas se ven con hora (`T05:00:00.000Z`)**: es medianoche de Lima en UTC; la fecha es correcta.
- **Cambió la URL del túnel**: actualiza `.env`, `docker compose up -d` y vuelve a publicar el trigger.
- **Telegram no recibe nada**: revisa `getWebhookInfo`. Si la URL no es la del túnel actual o hay `pending_update_count`, republica el workflow y verifica `/healthz`.
- **El puerto 5678 no responde**: `docker compose ps` y `docker logs n8n`.

## Seguridad y backups

- El token del bot solo en **Credentials**.
- El puerto está publicado en `127.0.0.1`, no en toda la red.
- El túnel expone n8n a Internet mientras esté activo; ciérralo al terminar y usa una cuenta con contraseña.
- `.env` no contiene secretos hoy. Si agregas tokens, añade `.env` a `.gitignore`.
- El workflow **"Backup n8n"** respalda base + config cada día a las 23:00 en `backups/` (retención 7).
- Respalda también el volumen completo `n8n_data` antes de migrar de máquina.

## Portabilidad y backup

Todo el estado (workflows, credenciales, Data Tables y ejecuciones) vive en el volumen `n8n_data`.

```powershell
docker run --rm -v automatizaciones_n8n_data:/data -v ${PWD}:/backup alpine tar czf /backup/n8n_data.tar.gz -C /data .
```

Restaurar en otra máquina:

```powershell
docker run --rm -v automatizaciones_n8n_data:/data -v ${PWD}:/backup alpine tar xzf /backup/n8n_data.tar.gz -C /data
```

Los workflows están versionados en `workflows/`. Para importarlos: **Workflows → Import from File**. Después de importar, vuelve a seleccionar la credencial de Telegram y confirma que las Data Tables apunten a `clientes`, `envios` y `config`.

> El JSON no contiene secretos, pero sí referencias a IDs de credenciales del entorno original. Al importarlo en otra instancia hay que reasignar la credencial.

## Estructura del repositorio

```text
.
├── docker-compose.yml      # n8n, volumen y variables
├── .env                    # URL del túnel y proxy hops
├── readme.md               # este documento
├── ROADMAP.md              # fases, checkboxes y criterios de aceptación
├── workflows/
│   ├── segunda.json           # seguimiento de "Más tarde" y recordatorios
│   ├── bot-telegram.json      # alta de clientes + respuestas a botones
│   ├── alertas-error.json     # Error Workflow
│   ├── resumen-diario.json    # resumen operativo diario
│   ├── seguimiento.json       # recordatorios sin respuesta
│   ├── agenda.json            # reserva de citas
│   ├── recordatorio-citas.json # avisos 24 h y 2 h antes
│   ├── cierre-del-dia.json    # realizada / no asistió
│   ├── aviso-asistencia.json  # aviso a la hora de la cita
│   ├── reactivacion.json      # campaña 60/90 días sin servicio
│   └── backup-n8n.json        # backup diario 23:00 (base + config)
└── scripts/
    ├── reconnect-tunnel.ps1      # reconecta el túnel y re-registra el webhook
    ├── tunnel-watchdog.ps1       # revisa y reconecta el túnel automáticamente
    ├── set-telegram-webhook.js   # setWebhook dinámico (se ejecuta en el contenedor)
    ├── seed-test-citas.js        # citas de prueba puntuales
    ├── seed-demo-week.js         # agenda demo de una semana
    ├── seed-reactivacion.js      # cliente demo para 60/90 días
    ├── seed-seguimiento.js       # deja el demo para probar "Más tarde"
    ├── seed-historial.js         # citas de prueba de todo el año
    ├── seed-mvp.js               # 60 citas demo en 3 meses (Oct–Dic)
    ├── backup-container.js       # backup diario ejecutado por el workflow
    ├── backup-db.js              # VACUUM INTO dentro del contenedor
    ├── backup-n8n.ps1            # respaldo manual (DB + config)
    ├── restore-n8n.ps1           # restaura un respaldo
    ├── install-backup-task.ps1   # tarea de Windows opcional (desactivada)
    ├── migrate-idempotencia.js   # índice único en envios
    └── migrate-citas-unica.js    # índice único parcial en citas
```

## Roadmap

Ver [`ROADMAP.md`](./ROADMAP.md). Fase 3 en curso: reserva de citas implementada; siguiente: cierre diario con realizada/no asistió.
