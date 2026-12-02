# Recordatorios para peluquería — n8n + Telegram

[![validate](https://github.com/Sublian/n8n-telegram-booking-mvp/actions/workflows/validate.yml/badge.svg)](https://github.com/Sublian/n8n-telegram-booking-mvp/actions/workflows/validate.yml)

<p align="center">
  <img src="docs/screenshots/01-hero.webp" alt="Automatización de reservas por Telegram con n8n" width="100%">
</p>

Automatización que recuerda a cada cliente su próximo servicio, deja trazabilidad de cada envío y notifica al dueño del negocio. Corre en Docker, en local, y puede probarse "como productiva" con un túnel de Cloudflare.

## En 30 segundos

- **Problema:** citas olvidadas, no-show y clientes que no vuelven.
- **Solución:** bot de Telegram + n8n para reservar, recordar, confirmar, cerrar, pedir reseña y reactivar clientes.
- **Stack:** n8n 2.46, Telegram Bot API, Data Tables sobre SQLite, Docker y Cloudflare Tunnel para demo.
- **Estado:** MVP funcional y demo local; no es un SaaS multi-tenant ni un servicio 24/7.
- **Seguridad:** sin tokens en el repo; ver [`SECURITY.md`](./SECURITY.md).

## Meta

Reducir el olvido de citas y aumentar la recompra: que cada cliente reciba un recordatorio oportuno por Telegram, que el negocio sepa qué se envió y a quién, y que la automatización evolucione hacia una conversación real (respuesta del cliente → cita agendada).

## Nicho y modelo

- **Primer cliente:** barbero o manicurista unipersonal, una silla y un servicio base.
- **Modelo inicial:** instalación + soporte mensual, con una instancia por cliente mientras se validan 3–5 negocios.
- **Multi-negocio:** el MVP es single-tenant. La tabla `negocios`/`negocio_id` y la configuración en BD quedan para la fase de productización (fase 5); no son requisito para la primera venta.
- **Multi-servicio/multi-profesional:** se evalúa si el prospecto tiene 2–4 sillas; para un unipersonal alcanza el servicio base.
- **Horario MVP:** barbería 14:00–22:00; Delsya 10:00–22:00 (agenda específica). El onboarding avisa si se configura otro horario porque el teclado estático todavía no se genera desde la config; eso queda para fase 2.

## Alcance

**Incluido en el MVP**

- Ciclo completo: captación → reserva → recordatorio → confirmación → asistencia/cierre → reseña → recompra/reactivación → seguimiento y administración.
- n8n en Docker con volumen persistente, SQLite y zona horaria `America/Lima`.
- Data Tables `clientes`, `citas`, `envios`, `conversaciones`, `resenas` y `config`.
- Bot de Telegram con auto-registro, comandos, reservas, cancelación/reprogramación, confirmación y opt-out.
- Agenda con 7 días, franjas de 30 min (barbería 14:00–21:30; Delsya 10:00–21:30), bloqueo de doble reserva, rechazo del dueño y vistas **Hoy / Semana / Pendientes / Métricas / Mes / Historial**.
- Recordatorios 24 h/2 h, aviso de asistencia, cierre 22:15 y reseñas 1–5.
- Recompra a 21 días, reactivación 60/90, “Más tarde”/“No por ahora” a 7 días y “No recibir más”.
- Resumen diario, seguimiento de no respuesta, backups automáticos, watchdog de túnel e idempotencia.
- Data demo: barbería 60 citas / 10 clientes; Delsya 120 / 20; scripts de siembra y purga.

**Fuera de alcance por ahora**

- WhatsApp, pagos, Google Calendar/Cal.com, IA, multi-sede y panel web.
- Hosting 24/7 con dominio/HTTPS estable. Para la demo se usa Quick Tunnel + tarea watchdog (activar); para un cliente que paga es **bloqueante**.
- Cumpleaños y frecuencia por servicio (fases 4/5).

El detalle y el orden están en [`ROADMAP.md`](./ROADMAP.md); la operación diaria, demo, onboarding y migración están en [`RUNBOOK.md`](./RUNBOOK.md).

## Instancias

| Instancia | n8n | Bot | Horario | Servicio | Data demo | Backup |
|---|---|---|---|---|---|---|
| Barbería | `5678` | `@SublianBot` | 14:00–22:00 | Corte | 60 citas / 10 clientes / 10 reseñas | `backups/` |
| Delsya | `5679` | `@Sublian2Bot` | 10:00–22:00 | Cejas | 120 citas / 20 clientes / 20 reseñas | `backups/delsya/` |

## Demo visual

Capturas de la demo con datos de prueba. No representan clientes reales.

### Reserva por Telegram

| Inicio | Fechas | Confirmación |
|:---:|:---:|:---:|
| <img src="docs/screenshots/03-bot-reserva1.webp" width="220" alt="Inicio de reserva por Telegram"> | <img src="docs/screenshots/03-bot-reserva2.webp" width="220" alt="Selección de fecha de la cita"> | <img src="docs/screenshots/03-bot-reserva3.webp" width="220" alt="Confirmación de la cita"> |

### Panel del dueño

| Agenda | Métricas | Mes |
|:---:|:---:|:---:|
| <img src="docs/screenshots/04-agenda-metricas1.webp" width="220" alt="Menú /agenda del dueño"> | <img src="docs/screenshots/04-agenda-metricas2.webp" width="220" alt="Métricas del negocio"> | <img src="docs/screenshots/04-agenda-metricas3.webp" width="220" alt="Resumen del mes"> |

| Detalle | Historial |
|:---:|:---:|
| <img src="docs/screenshots/04-agenda-metricas4.webp" width="220" alt="Detalle de citas del mes"> | <img src="docs/screenshots/04-agenda-metricas5.webp" width="220" alt="Historial de meses"> |

## Estado actual

- **MVP funcional y listo para demo/venta.** Fases 1, 1.5, 2 y 3 cerradas; Fase 4 implementada en su mayoría; Fase 5 pendiente.
- Workflows activos: Bot Telegram, Agenda, Recordatorios de cita, Aviso de asistencia, Cierre del dia, Resumen diario, Segunda, Reactivacion, Seguimiento y Backup n8n.
- `Alertas de error` está enlazado como `errorWorkflow`; no necesita estar activo. `My workflow` es un workflow por defecto sin uso.
- Recordatorios 24 h/2 h con **Sí asistiré / Reprogramar / Cancelar**; confirmación real validada en `conversaciones`.
- Cierre 22:15 con Realizada/No asistió; reseña 1–5 y promedio en Métricas.
- `/agenda`: Hoy, Semana, Pendientes, Métricas, Mes e Historial (12 meses estáticos).
- El teclado de fechas marca **🔴 Completo** cuando un día ya no tiene franjas libres.
- Recompra/reactivación activos; “No por ahora”/“Más tarde” a 7 días; “No recibir más” desactiva `acepta_recordatorios`.
- Doble reserva bloqueada por índice único parcial `ux_citas_franja_confirmada`; si dos clientes coinciden, el segundo recibe “horario ocupado”.
- Backup automático diario a las 23:00 dentro de n8n (base + config, retención 7). La tarea `n8n-backup` de Windows está desactivada.
- Tarea `n8n-tunnel-watchdog` creada cada 5 minutos para **barbería**, **actualmente desactivada**. Delsya no tiene tarea; usa el watchdog parametrizado o el wrapper async. Los scripts distinguen por puerto y no matan el túnel de la otra instancia.
- Onboarding por script (`scripts/onboarding.ps1`) y smoke tests (`scripts/run-smoke-tests.ps1`) disponibles.
- `SECURITY.md` y CI de validación (`scripts/validate-repo.js`) agregados para el repo público.
- Data demo: barbería 60 citas / 10 clientes; Delsya 120 citas / 20 clientes; 2 clientes reales en barbería.
- Instancia **Delsya** (demo) en `127.0.0.1:5679` con bot propio, servicio **Cejas** 10:00–22:00, 20 clientes, 120 citas y 20 reseñas demo.
- Para **demo**: Quick Tunnel y backup local alcanzan. Para un **cliente que paga** son bloqueantes la URL 24/7 estable y el backup fuera del disco; la purga de demo es obligatoria antes de operar.

## Arquitectura

<p align="center">
  <img src="docs/screenshots/02-arquitectura.webp" alt="Arquitectura: cliente, n8n, dueño y Data Tables" width="100%">
</p>

```text
Docker (n8n 2.46)
  └── volumen n8n_data
        ├── workflows
        ├── credenciales (token de Telegram cifrado)
        └── Data Tables
              ├── clientes
              ├── citas
              ├── envios
              ├── conversaciones
              ├── resenas
              └── config

Segunda (recompra 21 días)
  Schedule Trigger (09:00 America/Lima)
    → Get clientes activos
    → Code: normaliza fechas + valida + filtra vencidos
    → Telegram: Send Message (retry 3 intentos)
        ├── éxito → Insert envío (log) → Update cliente por id
        └── error → Insert error (log) → Alertar al dueño
    → lee proximo_recordatorio; el Bot reprograma Más tarde/No por ahora a 7 días
    → Code: resumen (solo envíos exitosos)
    → Telegram: resumen al dueño

Bot Telegram
  Telegram Trigger (message + callback_query)
    ├── mensaje → Code: extrae chat_id y nombre
    │             → Data table: busca cliente por chat_id
    │                 ├── nuevo  → upsert + bienvenida
    │                 └── existe → si escribe una intención, recuerda usar los botones
    ├── /agenda (dueño) → menú Hoy / Semana / Pendientes / Métricas / Mes / Historial
    ├── /consulta, /micita o /start (cliente)
    │     → Mi próxima cita + estadísticas [Reprogramar / Cancelar / Nueva cita]
    │     → o "No tienes cita" [Agendar]
    ├── /ayuda (cliente) → solo comandos de cliente (no muestra /agenda)
    └── callback → answerCallbackQuery
                  → Code: parsea acción e id del cliente/cita
                  → Data table: actualiza proximo_recordatorio, registra opt-out o confirmación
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
    → Code: mensajes de recompra (tipo recordatorio) con más de 48 h sin respuesta
    → conversaciones (accion = sin_respuesta, estado = seguimiento)
    → Telegram al dueño

Agenda (invocada por Bot Telegram)
  Sí → fechas (próximos 7 días; 🔴 Completo si no hay franjas) → horarios estáticos 14:00–21:30 con 🟢/🔴
    → valida disponibilidad → crea cita confirmada
    → índice único parcial evita doble reserva; si choca, responde "ocupado"
    → avisa al dueño (Rechazar) → confirma al cliente
    → si el dueño rechaza: cancela y el cliente elige otro horario
    → /agenda Hoy / Semana / Pendientes / Métricas / Mes / Historial
    → al marcar Realizada: pide calificación 1–5 al cliente y guarda en resenas

Recordatorios de cita
  Cada 15 minutos
    → Get citas confirmadas
    → Code: envía 24 h antes y 2 h antes, sin duplicar
    → Telegram al cliente [Sí asistiré] [Reprogramar] [Cancelar]
    → registro en envios y flags en citas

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
    → Telegram al cliente [Sí agendar] [Más tarde] [No por ahora] [No recibir más]
    → registro en envios (reactivacion_60 / reactivacion_90)
    → resumen al dueño

Backup n8n
  Cada día 23:00 America/Lima
    → Execute Command: scripts/backup-container.js
    → VACUUM INTO database.sqlite + config
    → backups/n8n_yyyy-MM-dd_HH-mm-ss/ (retención 7)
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

`chat_id`, `cliente_id`, `nombre`, `accion` (`si`, `luego`, `no`, `baja`, `cliente_ok`, `sin_respuesta`), `estado` (`pendiente` para "Sí", `informativo` para el resto, `confirmado` al confirmar asistencia, `baja` al pedir no recibir más, `seguimiento` para mensajes de recompra sin respuesta, `agendada` al completar la reserva), `mensaje_id`, `created_at`. Registra la respuesta del cliente y permite dar seguimiento a las solicitudes y a los recordatorios sin contestar.

### `citas`

`cliente_id`, `chat_id`, `nombre`, `fecha` (`yyyy-MM-dd`), `hora_inicio` (`HH:mm`), `hora_fin`, `duracion_min`, `servicio`, `estado` (`confirmada`, `cancelada`, `realizada`, `no_asistio`), `origen`, `created_at`, `recordatorio_24h`, `recordatorio_2h`, `aviso_asistencia`. El flujo de agenda crea citas de 30 min: barbería 14:00–21:30, Delsya 10:00–21:30; los flags evitan repetir recordatorios y avisos de asistencia.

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

Crear el `.env` local a partir del ejemplo:

```powershell
Copy-Item .env.example .env
```

Variables relevantes del `.env`:

```env
N8N_PUBLIC_URL=https://tu-tunel.trycloudflare.com/
N8N_PROXY_HOPS=1

DUENO_CHAT_ID=000000000
NOMBRE_NEGOCIO=Barbería Demo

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

Tablas usadas: `clientes`, `citas`, `envios`, `conversaciones`, `resenas` y `config`. Los workflows versionados en `workflows/` referencian los IDs de esas tablas; si las recreas, revisa que los nodos sigan apuntando a las tablas correctas. Después de importar un workflow, reasigna la credencial de Telegram.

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

No ejecutes `reconnect-tunnel.ps1` en primer plano: espera al túnel y a n8n, y bloquea la sesión. Usa el lanzador asíncrono:

```powershell
# Barbería
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\reconnect-tunnel-async.ps1 `
  -Port 5678 -EnvPath .env -ComposeFile docker-compose.yml -Container n8n

# Delsya
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\reconnect-tunnel-async.ps1 `
  -Port 5679 -EnvPath instances/delsya/.env `
  -ComposeFile instances/delsya/docker-compose.yml -Container n8n-delsya
```

Devuelve `PID` y `LOG` inmediatamente. El proceso hijo sigue en segundo plano. Para ver el avance:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\instance-status.ps1 `
  -Port 5679 -EnvPath instances/delsya/.env -Container n8n-delsya
```

`reconnect-tunnel.ps1` ahora solo detiene el `cloudflared` de la instancia indicada por `-Port`; no mata el túnel de la otra instancia.

### Vigilancia automática (demo sin VPS)

`scripts/tunnel-watchdog.ps1` acepta `-Port`, `-EnvPath`, `-ComposeFile` y `-Container`; revisa local y público, y reconecta solo esa instancia.

La tarea `n8n-tunnel-watchdog` es **solo barbería** y está desactivada. Para Delsya no hay tarea creada:

```powershell
# Barbería
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\tunnel-watchdog.ps1 `
  -Port 5678 -EnvPath .env -ComposeFile docker-compose.yml -Container n8n

# Delsya
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\tunnel-watchdog.ps1 `
  -Port 5679 -EnvPath instances/delsya/.env `
  -ComposeFile instances/delsya/docker-compose.yml -Container n8n-delsya
```

No actives el watchdog de la barbería pensando que cubre Delsya: son procesos y URLs distintos. Para producción sigue siendo mejor un VPS o un named tunnel con dominio.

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

### Datos y casos de prueba actuales

- `scripts/seed-mvp.js` crea **10 clientes demo** (ids 11–20, chats `test-*`), **60 citas** (oct–dic 2026) y **10 reseñas**. No toca clientes reales.
- `scripts/seed-delsya.js` crea la demo de Delsya con servicio **Cejas** y chats `test-delsya-*`; acepta `--clientes`, `--citas` y `--resenas` (por defecto 20/120/20).
- `scripts/seed-demo-week.js` sigue disponible para una agenda corta de 7 días; `seed-historial.js`, `seed-reactivacion.js` y `seed-seguimiento.js` sirven para pruebas puntuales.
- `scripts/purge-demo.js` elimina datos demo. `scripts/purge-keep-real.js` conserva ids fijos 1 y 10: **no lo uses si ya incorporaste un cliente real nuevo**.
- Para la venta se muestra la data demo como ejemplo; antes de operar con un cliente real hay que purgarla.

### Probar alertas y resumen diario

- **Alertas de error:** abre el workflow y pulsa **Execute workflow**. En modo manual, el Error Trigger devuelve un ejemplo y debe llegarte la alerta al dueño.
- **Resumen diario:** está activo a las 09:10. Para probarlo, pulsa **Execute workflow**: lee `envios` y `conversaciones` y envía el resumen.
- **Seguimiento:** está activo a las 10:00. Solo procesa mensajes de recompra (`tipo = recordatorio`) con más de 48 h sin respuesta. Para probarlo, ajusta temporalmente el `enviado_at` de una fila en `envios` a más de 48 h atrás; revisa `conversaciones` (`accion = sin_respuesta`) y el aviso al dueño.

### Probar la agenda

1. Desde el cliente usa `/consulta`/`/start` → **Agendar**, o ejecuta **"Segunda"** y pulsa **"Sí, agendar"**.
2. Elige una fecha (o escríbela como `2026-11-20` o `20/11`). Los días sin disponibilidad aparecen como **🔴 Completo**. El teclado de horarios es estático 14:00–21:30 y muestra 🟢 libre / 🔴 ocupado o vencido.
3. Al elegir una franja libre, se crea la cita en `citas`, se confirma al cliente y el dueño recibe el aviso con **Rechazar**. Si la franja se ocupó entre el teclado y el clic, el índice único lo bloquea, se responde "ocupado" y se refresca el teclado.

Para probar un día completo:

```powershell
docker cp scripts/seed-full-day.js n8n:/tmp/seed-full-day.js
docker exec -e NODE_PATH=/usr/local/lib/node_modules/n8n/node_modules n8n node /tmp/seed-full-day.js
```

Luego abre el teclado de fechas: el día de mañana debe salir **🔴 Completo**. Limpieza:

```powershell
docker exec -e NODE_PATH=/usr/local/lib/node_modules/n8n/node_modules n8n node /tmp/seed-full-day.js --cleanup
```
4. Pulsa **Rechazar** desde el chat del dueño: la cita pasa a `cancelada` y el cliente recibe nuevas fechas para elegir otro horario.

### Agenda demo de la semana

`scripts/seed-demo-week.js` crea **23 citas** de hoy a +7 días con 5 clientes (Ana Torres, Carlos Ruiz, María López, Diego Salazar y Lucía Ramos), distribuidas entre 14:00 y 21:30.

> Para la demo comercial principal usa `seed-mvp.js` (60 citas / 10 clientes). Este script es una agenda corta de 7 días.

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

El workflow **"Reactivacion"** ya está activo a las 10:30. Para probarlo sin esperar, ábrelo en la UI y pulsa **Test workflow**. El comando `n8n execute` de la CLI no puede iniciar un **Schedule Trigger**.

- Debe llegar: "Hola Luis, han pasado 2 meses desde tu último corte. ¿Te agendamos una cita?" con **Sí, agendar / Más tarde / No por ahora / No recibir más**.
- Al pulsar **Sí, agendar** sigue el flujo normal de fechas → horarios → cita.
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

Luego abre **"Segunda"** en n8n y pulsa **Test workflow** (ya está activa para correr a las 09:00):

- El cliente recibe: "Hola Luis Demo, te escribimos de Barbería Sublian. ¿Quieres agendar tu próxima cita?" con **Sí, agendar / Más tarde / No por ahora / No recibir más**.
- El dueño recibe el resumen: "Recordatorios enviados (fecha). Total: 1 - Luis Demo".
- El envío queda en `envios` con `tipo = recordatorio`.

### Backups e idempotencia

**Backups**

El workflow **"Backup n8n"** corre a las 23:00 dentro del contenedor. Crea `backups/n8n_yyyy-MM-dd_HH-mm-ss/` con `database.sqlite` (`VACUUM INTO`) y `config` (clave de credenciales cifradas), y conserva los últimos 7. No depende de que la sesión de Windows esté desbloqueada.

El respaldo manual sigue disponible y acepta `-Container`/`-BackupRoot`:

```powershell
# Barbería
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\backup-n8n.ps1 `
  -Container n8n -BackupRoot backups

# Delsya
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\backup-n8n.ps1 `
  -Container n8n-delsya -BackupRoot backups\delsya
```

Restaurar:

```powershell
# Barbería
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\restore-n8n.ps1 `
  -BackupDir .\backups\n8n_... -Container n8n

# Delsya
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\restore-n8n.ps1 `
  -BackupDir .\backups\delsya\n8n_... -Container n8n-delsya
```

Delsya usa su propia carpeta `backups/delsya/`; su workflow **Backup n8n** es una copia independiente. El restore de Delsya no se ha probado aún: hazlo antes de un cliente real.

Tarea de Windows opcional **solo barbería** (Delsya usa su workflow `Backup n8n` y `backups/delsya/`):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-backup-task.ps1
Disable-ScheduledTask -TaskName 'n8n-backup'
```

`backups/` está en `.gitignore`; no lo subas al repo. El contenedor lo monta en `/backups` y el script `scripts/backup-container.js` se monta como solo lectura.

Sin cliente/VPS, el backup local es suficiente para la demo. Antes del primer cliente que paga, copia los backups a OneDrive/USB/otro disco y prueba un **restore**; no es urgente hoy, pero sí antes de cobrar.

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

1. Crea una cita confirmada para dentro de las próximas 24 h (o 2 h) usando un chat real; no uses `origen='test'`.
2. Ejecuta **"Recordatorios de cita"** manualmente o espera el tick de 15 minutos.
3. Verifica `citas`: `recordatorio_24h`/`recordatorio_2h` pasan a `true`.
4. Verifica `envios`: aparecen filas `tipo = cita_24h` y `tipo = cita_2h`.
5. Si lo ejecutas de nuevo, no debe duplicar.

### Probar cierre del día

1. **"Cierre del dia"** está activo a las 22:15; para probarlo, ejecútalo manualmente.
2. Debe enviar un mensaje por cada cita de hoy confirmada con **Realizada / No asistió**.
3. Pulsa **Realizada**: la cita pasa a `realizada`, el cliente actualiza `ultimo_servicio`/`proximo_recordatorio` y se pide la reseña.
4. Si pulsas **No asistió**, la cita queda en `no_asistio` y se avisa al dueño.

### Probar /agenda

1. **"Bot Telegram"** y **"Agenda"** están activos.
2. Desde el chat del dueño envía `/agenda`.
3. Debe aparecer el menú **Hoy / Semana / Pendientes / Métricas / Mes / Historial**.
4. **Hoy** y **Semana** listan las citas; las canceladas no se muestran.
5. **Pendientes** envía las citas de hoy aún confirmadas con **Realizada / No asistió**.
6. **Métricas** muestra los últimos 7 días: realizadas, no-show, canceladas, tasa de no-show, promedio de reseñas y próximas citas.
7. **Mes** resume el mes actual con detalle por día; **Historial** muestra el teclado de 12 meses y el detalle del mes elegido.

### Probar aviso de asistencia

1. **"Aviso de asistencia"** está activo cada 10 minutos.
2. Cuando una cita de hoy cumpla su hora (o hasta 30 min después), el dueño recibe "¿Llegó ...?" con **Realizada / No asistió**.
3. Al marcar, la cita se actualiza y el cierre de 22:15 ya no la vuelve a preguntar.
4. Si nadie la marca, el cierre diario sigue funcionando como respaldo.

### Probar reseñas

1. En `/agenda → Pendientes`, marca una cita real de hoy como **Realizada**.
2. El cliente recibe la pregunta con botones **1–5**.
3. Pulsa una calificación.
4. `/agenda → Métricas` muestra la **calificación promedio** de los últimos 7 días.
5. Las citas de prueba no piden reseña.

### Probar cancelar / reprogramar

1. Usa un aviso de 24 h de una cita real o ejecuta **"Recordatorios de cita"** con una cita dentro de 24 h.
2. Debe llegar el aviso con **Sí asistiré / Reprogramar / Cancelar**.
3. **Cancelar:** la cita pasa a `cancelada`, el cliente recibe el aviso y el dueño también.
4. **Reprogramar:** la cita actual se cancela, el cliente recibe las fechas y al elegir una nueva se crea otra cita.

### Probar /consulta del cliente

1. **"Bot Telegram"** está activo (si lo editaste, vuelve a publicarlo).
2. Desde el chat del cliente envía `/consulta`, `/micita` o `/start`.
3. Si tiene cita: verá fecha, hora, negocio y servicio, más sus estadísticas (última visita, servicios realizados, canceladas, no asistió, frecuencia y cliente desde), con **Reprogramar / Cancelar**. El botón "Nueva cita" se oculta para evitar una segunda reserva.
4. Si no tiene cita: verá "No tienes una cita agendada" con **Agendar**.
5. Si pulsa un botón viejo de "Nueva cita" teniendo una cita activa, el bot responde de inmediato que ya tiene una cita y no muestra fechas.
6. `/ayuda` lista solo los comandos de cliente: `/consulta`, `/micita`, `/start` y `/ayuda`. El comando de dueño `/agenda` no se muestra.

## Agregar un cliente nuevo (tercero)

Telegram no permite que un bot escriba primero: la persona debe iniciar la conversación.

1. La persona abre el bot (`@SublianBot` en este entorno) y envía `/start` o cualquier primer mensaje.
2. El workflow **"Bot Telegram"** toma `chat.id` y el nombre, y hace **upsert** en `clientes` por `chat_id`:
   - `activo = true`
   - `acepta_recordatorios = true`
   - `es_prueba = false`
   - `frecuencia_dias`, `proximo_recordatorio` y `ultimo_recordatorio` quedan en null hasta que el salón registre el primer servicio.
3. El cliente recibe una respuesta de bienvenida.
4. El workflow **Bot Telegram** debe estar activo y el túnel arriba para recibir el `/start`.

Si la persona ya existía, **no se repite la bienvenida** ni se sobrescriben sus datos. El bot solo responde con una indicación de usar los botones si el mensaje parece una intención ("sí", "no", "luego", "más tarde").

## Onboarding de un negocio

Para una instancia nueva o para cambiar la configuración de una existente:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\onboarding.ps1 `
  -NombreNegocio "Barbería Sublian" `
  -DuenoChatId 123456789 `
  -HoraApertura "14:00" `
  -HoraCierre "22:00" `
  -DuracionServicio 30 `
  -DiasReserva 7 `
  -NombreServicio "Corte"
```

- `-DryRun` muestra los valores sin modificar `.env` ni reiniciar n8n.
- `-PurgeDemo` elimina la data demo al finalizar; úsalo antes de operar con el cliente real.
- El script actualiza `.env`, recrea n8n y re-registra el webhook. Después revisa la credencial de Telegram y envía `/start` desde el chat del dueño.
- **Horario soportado por `onboarding.ps1`:** 14:00–22:00 (barbería). Si pasas otro horario, el script avisa porque el teclado estático aún muestra 14:00–21:30.
- **Delsya no se creó con `onboarding.ps1`:** se clonó la instancia y se usó `agenda-delsya.json` para 10:00–21:30. El onboarding genérico todavía no genera ese teclado.
- Esta configuración es **por instancia**. La configuración multi-negocio en BD queda para la fase 5.

## Multi-instancia (para 3–5 clientes)

Cada cliente necesita:

- bot de Telegram propio y token propio;
- credencial de Telegram en su instancia;
- URL estable propia (VPS/dominio o named tunnel; Quick Tunnel solo para demo);
- `.env`, volumen y contenedor propios;
- onboarding, purga de demo, smoke tests y prueba end-to-end;
- backup fuera del disco.

El MVP es single-tenant. `onboarding.ps1` configura una instancia, pero **no crea bots ni credenciales**; eso forma parte del checklist de instalación.

La instancia **Delsya** ya está creada en local:

```powershell
docker compose -f .\instances\delsya\docker-compose.yml up -d
```

- n8n: `http://localhost:5679`
- Config: `instances/delsya/.env`
- Seed: `scripts/seed-delsya.js`
- Smoke tests: `scripts/run-smoke-tests.ps1 -Container n8n-delsya`
- Reconexión sin bloquear: `scripts/reconnect-tunnel-async.ps1 -Port 5679 -EnvPath instances/delsya/.env -ComposeFile instances/delsya/docker-compose.yml -Container n8n-delsya`
- Estado rápido: `scripts/instance-status.ps1 -Port 5679 -EnvPath instances/delsya/.env -Container n8n-delsya`

## Smoke tests

```powershell
# Barbería
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\run-smoke-tests.ps1 -Container n8n

# Delsya
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\run-smoke-tests.ps1 -Container n8n-delsya
```

Valida workflows activos, índices de idempotencia, doble reserva, confirmación/opt-out, recordatorios 24 h/2 h, Segunda, Reactivacion, día completo y cantidad de botones del teclado según la config (16 en barbería, 24 en Delsya).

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

Si la respuesta llega después de 48 h, la notificación al dueño se marca como `(respuesta tardía)`. Si el cliente no responde a un mensaje de recompra (`tipo = recordatorio`), el workflow **"Seguimiento"** lo marca como `sin_respuesta` después de 48 h y avisa al dueño.

## Troubleshooting

- **`bad webhook: An HTTPS URL must be provided`**: estás usando `localhost`. Levanta el túnel y actualiza `N8N_PUBLIC_URL`.
- **`409 Conflict: can't use getUpdates while webhook is active`**: el bot tiene webhook. Usa el trigger o ejecuta `deleteWebhook`.
- **El trigger dispara una sola vez**: en modo prueba escucha una sola petición. Publica el workflow para producción.
- **Las fechas se ven con hora (`T05:00:00.000Z`)**: es medianoche de Lima en UTC; la fecha es correcta.
- **Cambió la URL del túnel**: ejecuta `scripts/reconnect-tunnel-async.ps1` para esa instancia; actualiza `.env`, recrea n8n y re-registra el webhook sin bloquear la sesión.
- **Telegram no recibe nada**: revisa `getWebhookInfo` y `scripts/instance-status.ps1`. Si la URL no es la del túnel actual o hay `pending_update_count`, lanza el wrapper async y verifica `/healthz`.
- **El puerto 5678 no responde**: `docker compose ps` y `docker logs n8n`.

## Seguridad y backups

- El token del bot solo en **Credentials**.
- El puerto está publicado en `127.0.0.1`, no en toda la red.
- El túnel expone n8n a Internet mientras esté activo; ciérralo al terminar y usa una cuenta con contraseña.
- `.env` está en `.gitignore`; usa `.env.example` como plantilla. Los tokens viven solo en **Credentials** de n8n, nunca en el repo.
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

Los workflows están versionados en `workflows/`. Para importarlos: **Workflows → Import from File**. Después de importar, vuelve a seleccionar la credencial de Telegram y confirma que las Data Tables apunten a `clientes`, `citas`, `envios`, `conversaciones`, `resenas` y `config`.

> El JSON no contiene secretos, pero sí referencias a IDs de credenciales del entorno original. Al importarlo en otra instancia hay que reasignar la credencial.

## Estructura del repositorio

```text
.
├── docker-compose.yml      # n8n, volumen y variables
├── .env.example            # plantilla pública (sin datos reales)
├── .env                    # configuración local (ignorada por Git)
├── readme.md               # este documento
├── ROADMAP.md              # fases, checkboxes y criterios de aceptación
├── RUNBOOK.md              # operación, demo, onboarding, VPS, backup y multi-instancia
├── SECURITY.md             # política de reporte y manejo de secretos
├── .github/
│   ├── dependabot.yml      # actualizaciones semanales de GitHub Actions
│   └── workflows/
│       └── validate.yml    # CI: valida workflows JSON y archivos sensibles
├── docs/screenshots/       # hero, arquitectura y capturas de la demo
├── instances/
│   └── delsya/             # segunda instancia (n8n 5679, Cejas, bot propio)
├── workflows/
│   ├── segunda.json           # seguimiento de "Más tarde" y recordatorios
│   ├── bot-telegram.json      # alta de clientes + respuestas a botones
│   ├── alertas-error.json     # Error Workflow
│   ├── resumen-diario.json    # resumen operativo diario
│   ├── seguimiento.json       # mensajes de recompra sin respuesta
│   ├── agenda.json            # reserva de citas (barbería, 14:00–21:30)
│   ├── agenda-delsya.json     # reserva de citas para Delsya (10:00–21:30)
│   ├── recordatorio-citas.json # avisos 24 h y 2 h antes
│   ├── cierre-del-dia.json    # realizada / no asistió
│   ├── aviso-asistencia.json  # aviso a la hora de la cita
│   ├── reactivacion.json      # campaña 60/90 días sin servicio
│   └── backup-n8n.json        # backup diario 23:00 (base + config)
└── scripts/
    ├── reconnect-tunnel.ps1      # reconecta una instancia (síncrono, para tareas)
    ├── reconnect-tunnel-async.ps1 # lanza la reconexión sin bloquear la sesión
    ├── instance-status.ps1       # estado rápido de una instancia
    ├── tunnel-watchdog.ps1       # revisa y reconecta una instancia
    ├── set-telegram-webhook.js   # setWebhook dinámico (se ejecuta en el contenedor)
    ├── onboarding.ps1            # configura negocio, reinicia n8n y registra webhook
    ├── run-smoke-tests.ps1       # ejecuta smoke tests contra la instancia
    ├── smoke-tests.js            # pruebas de workflows, índices y callbacks
    ├── validate-repo.js          # CI: JSON, secretos y archivos sensibles
    ├── seed-test-citas.js        # citas de prueba puntuales
    ├── seed-demo-week.js         # agenda demo de una semana
    ├── seed-reactivacion.js      # cliente demo para 60/90 días
    ├── seed-seguimiento.js       # deja el demo para probar "Más tarde"
    ├── seed-historial.js         # citas de prueba de todo el año
    ├── seed-mvp.js               # 60 citas demo en 3 meses (Oct–Dic)
    ├── seed-delsya.js            # 120 citas demo para Delsya (--clientes/--citas)
    ├── seed-full-day.js          # llena un día para probar 🔴 Completo (--cleanup)
    ├── purge-all-business-data.js # limpia una instancia clonada
    ├── set-telegram-token.js     # reemplaza el token de Telegram en una instancia clonada
    ├── backup-container.js       # backup diario ejecutado por el workflow
    ├── backup-db.js              # VACUUM INTO dentro del contenedor
    ├── backup-n8n.ps1            # respaldo manual (DB + config)
    ├── restore-n8n.ps1           # restaura un respaldo
    ├── install-backup-task.ps1   # tarea de Windows opcional (desactivada)
    ├── migrate-idempotencia.js   # índice único en envios
    └── migrate-citas-unica.js    # índice único parcial en citas
```

## Roadmap

Ver [`ROADMAP.md`](./ROADMAP.md). El MVP está completo y activo; las siguientes fases son producción 24/7, WhatsApp y mejoras de segmentación.
