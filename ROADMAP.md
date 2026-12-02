# ROADMAP — Automatización de recordatorios para peluquería (n8n + Telegram)

- **Última actualización:** 2026-11-20
- **Estado:** MVP funcional y listo para demo/venta. Fases 1, 1.5, 2 y 3 cerradas; Fase 4 implementada en su mayoría; Fase 5 pendiente.
- **Entorno:** n8n 2.46.6 en Docker, zona horaria `America/Lima`, Data Tables sobre SQLite.
- **Objetivo:** recordar, agendar, confirmar, cerrar, pedir reseña y recuperar clientes por Telegram.
- **Runbook:** [`RUNBOOK.md`](./RUNBOOK.md) para operación, demo, onboarding, backup y VPS.

## Leyenda

- `[x]` Hecho
- `[ ]` Pendiente
- `[ ] (en curso)` Trabajándose ahora

---

## Estado actual

| Instancia | n8n | Bot | Horario | Servicio | Data demo | Backup |
|---|---|---|---|---|---|---|
| Barbería | `5678` | `@SublianBot` | 14:00–22:00 | Corte | 60 / 10 / 10 | `backups/` |
| Delsya | `5679` | `@Sublian2Bot` | 10:00–22:00 | Cejas | 120 / 20 / 20 | `backups/delsya/` |

- n8n corriendo en Docker con volúmenes persistentes `n8n_data` y `n8n_delsya_data`.
- Bot de Telegram creado y credencial `Telegram account` configurada.
- Data Table `clientes`: barbería 12 filas (2 reales + 10 demo `test-*`); Delsya 20 demo (`test-delsya-*`).
- Workflow **"Segunda"**: `Schedule Trigger → Get row(s) → Filtrar vencidos (Code) → Enviar notificacion → Insert row (éxito) / Registrar error → Alertar error → Update row(s) → Resumen lote → Enviar resumen`.
- Validado: envía recordatorios, registra éxitos/errores, alerta al dueño y resume el lote.
- Workflow **"Bot Telegram"** (antes "Registro de clientes"): `Telegram Trigger (message + callback_query) → ¿Es callback?`. Rama mensaje: registro con upsert y bienvenida. Rama callback: `answerCallbackQuery → actualizar fecha/opt-out → registrar conversación → responder al cliente → notificar al dueño`.
- Validado: un tercero envió su primer mensaje, quedó registrado y recibió la bienvenida.
- Implementado el CTA con botones Sí / Más tarde / No / No recibir más.
- Implementado el bloque UX: bienvenida solo para clientes nuevos, sin atribución de n8n, botones que se desactivan al responder, intención persistida en `conversaciones.estado`, manejo básico de texto libre y textos con acentos.
- Creados los workflows **"Alertas de error"** (Error Trigger → Telegram), **"Resumen diario"** (09:10, envios + conversaciones → Telegram) y **"Seguimiento"** (10:00, mensajes de recompra sin respuesta >48 h).
- Dueño y nombre del negocio salen de `DUENO_CHAT_ID` y `NOMBRE_NEGOCIO` en `.env`, referenciados con `$env`.
- Las respuestas después de 48 h se marcan como `(respuesta tardía)` en la notificación al dueño.
- Fase 3 cerrada: tabla `citas`, workflow **"Agenda"** (Sí → fechas → horarios → cita confirmada), rechazo del dueño y bloqueo de doble reserva con índice único parcial.
- Workflow **"Recordatorios de cita"** activo: cada 15 min envía 24 h y 2 h antes, con **Sí asistiré / Reprogramar / Cancelar** y flags anti-duplicado.
- Workflow **"Cierre del dia"** activo: 22:15, pide Realizada / No asistió; al marcar Realizada actualiza `ultimo_servicio` y `proximo_recordatorio` del cliente.
- Comando `/agenda` para el dueño con **Hoy / Semana / Pendientes / Métricas / Mes / Historial**.
- Comando `/consulta`, `/micita` o `/start` para el cliente: ve su próxima cita y puede cancelar, reprogramar o agendar.
- Aviso de asistencia a la hora de la cita y `/agenda` con Pendientes / Métricas.
- Post-servicio: el cliente califica 1–5 al marcar Realizada; promedio en Métricas.
- Agenda demo: barbería 60 citas / 10 clientes; Delsya 120 citas / 20 clientes (oct–dic 2026).
- Reactivación 60/90 días con botones Sí agendar / Más tarde / No por ahora / No recibir más y registro en `envios`.
- Seguimiento de "Más tarde" a 7 días con la Segunda (mensaje + resumen al dueño).
- `/agenda` con **Mes**: resumen del mes actual y detalle por día.
- `/agenda → Historial`: teclado estático de 12 meses con detalle del mes elegido.
- Tarea `n8n-tunnel-watchdog` es **solo barbería** y está desactivada. Delsya no tiene tarea; usa `tunnel-watchdog.ps1 -Port 5679 ...` o el wrapper async. Los scripts ya distinguen por puerto y no matan el túnel de la otra instancia.
- Índice único parcial `ux_citas_franja_confirmada` en `citas(fecha, hora_inicio)` para `estado='confirmada'`; `Crear cita` responde “horario ocupado” si dos clientes confirman a la vez.
- Activos: Bot Telegram, Agenda, Recordatorios de cita, Cierre del dia, Aviso de asistencia, Resumen diario, Segunda, Reactivacion, Seguimiento y Backup n8n.
- Instancia **Delsya** local (5679) con bot propio, servicio **Cejas** 10:00–22:00, 20 clientes, 120 citas y 20 reseñas demo; smoke tests parametrizados (`-Container n8n-delsya`).
- Segunda/Reactivacion/Seguimiento activados para el MVP; la data demo no recibe mensajes por los filtros `es_prueba`/`origen='test'`.
- Backup automático a las 23:00 dentro de n8n (`Backup n8n`), con retención de 7 copias en `backups/`.
- Recordatorios 24 h / 2 h con **Sí asistiré**; Segunda/Reactivacion con **No recibir más** (`acepta_recordatorios = false`) y "No por ahora" a 7 días.
- Teclado de horarios **estático**: barbería 14:00–21:30; Delsya 10:00–21:30. El dinámico de franjas libres se revirtió por fallos de despliegue.
- Data demo: barbería 60/10; Delsya 120/20; limpiar antes de producción.
- n8n 2.46: la versión activa usa la **publicada**; tras cambios directos en la BD hay que publicar/recargar y sincronizar `nodes` + `connections`.

## Nicho y modelo

- [x] Primer cliente: barbero o manicurista unipersonal, una silla y un servicio base.
- [x] Modelo inicial: instalación + soporte mensual; una instancia por cliente mientras se validan 3–5 negocios.
- [x] Onboarding por script (`scripts/onboarding.ps1`) y smoke tests parametrizados (`-Container`).
- [x] `SECURITY.md` + CI `validate.yml` que revisa JSON, secretos y archivos sensibles.
- [x] Segunda instancia demo: Delsya (Cejas 10:00–22:00) con `seed-delsya.js` y bot propio.
- [ ] Multi-negocio: `negocio_id` en todas las tablas, configuración en BD y bot por negocio o multi-tenant. Fase 5.
- [ ] Multi-servicio/multi-profesional: evaluar si el prospecto tiene 2–4 sillas.
- [x] Horario: barbería 14:00–22:00; Delsya 10:00–22:00 con `agenda-delsya.json`.
- [ ] Horario arbitrario: generar el teclado desde config en vez de ajustar `Enviar horarios` por instancia.
- [x] Multi-instancia Delsya: bot, token, credencial, URL y contenedor propios.
- [ ] Automatizar el alta de nuevas instancias clonadas (hoy es manual).
- [ ] VPS/URL estable: bloqueante para un cliente que paga; Quick Tunnel solo para demo.
- [ ] Backup fuera del disco y restore probado antes del primer cliente que paga.

## Lecciones operativas

- **Un solo Telegram Trigger activo por bot.** El registro y la respuesta al CTA deben convivir en un mismo workflow.
- **Un `chat_id` por cliente.** Varias filas de prueba con el mismo `chat_id` hacen que el upsert las actualice todas.
- **El quick tunnel no es estable.** Su URL cambia o expira; hay que actualizar `.env`, recrear n8n y republicar para forzar el `setWebhook`.
- Para producción se necesitará un named tunnel con dominio o un VPS.
- n8n bloquea `$env` por defecto: para leer `DUENO_CHAT_ID` y `NOMBRE_NEGOCIO` se habilitó `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`.
- Cuando un workflow tiene dos ramas que alimentan un mismo nodo, usar **Merge** para garantizar que ambas se ejecuten antes del nodo consumidor.
- `cloudflared` puede no quedar en el PATH de PowerShell; usar la ruta completa o `scripts/reconnect-tunnel.ps1`.
- El quick tunnel se cae cada cierto tiempo. `scripts/reconnect-tunnel.ps1` automatiza reconexión, `.env`, `docker compose up -d` y re-registro del webhook.
- **n8n 2.46 publica versiones:** la ejecución activa usa `activeVersionId`; editar solo `workflow_entity.nodes` no basta. Sincronizar `nodes` y `connections` en `workflow_entity` y en la fila publicada de `workflow_history`, y recargar (toggle/restart).
- **Actualizar nodos no es actualizar conexiones:** si se agregan salidas a un Switch, hay que actualizar también `connections`; si no, el switch ejecuta sin salida.
- **El teclado dinámico del nodo Telegram falló en este entorno;** para el MVP se usa teclado estático (12 meses, 16 horarios).

---

## Fase 1 — MVP de envío

- [x] Docker Compose con `N8N_WEBHOOK_URL`, `N8N_PROXY_HOPS`, puerto en `127.0.0.1`.
- [x] Credencial de Telegram (token solo en Credentials).
- [x] Data Table `clientes` con columnas: `nombre`, `chat_id`, `telefono`, `activo`, `frecuencia_dias`, `proximo_recordatorio`, `ultimo_recordatorio`, `ultimo_servicio`.
- [x] Tres casos de prueba con el mismo `chat_id`.
- [x] Schedule Trigger diario 09:00 America/Lima.
- [x] Code node que normaliza fechas a `yyyy-MM-dd` y filtra vencidos.
- [x] Envío de mensaje por Telegram.
- [x] Update de `ultimo_recordatorio` y `proximo_recordatorio`.
- [x] Prueba end-to-end: 2 mensajes enviados, 1 omitido.
- [x] Corrección del nodo Update (referencias al Code node y `activo` sin sobrescribir).

---

## Fase 1.5 — Robustez (cerrada)

### 1.5.1 Modelo de datos

- [x] Crear tabla `envios` para trazabilidad (id `3n86UxSky56uR8Ai`):
  - `cliente_id` (string)
  - `nombre` (string)
  - `chat_id` (string)
  - `tipo` (string: `recordatorio`, `confirmacion`, `resumen`)
  - `canal` (string: `telegram`)
  - `estado` (string: `ok`, `error`)
  - `mensaje_id` (string)
  - `error` (string)
  - `execution_id` (string)
  - `enviado_at` (date)
- [x] Agregar columna `acepta_recordatorios` (boolean) a `clientes`.
- [x] Agregar columna `es_prueba` (boolean) a `clientes`.
- [x] Crear tabla `config` (id `UBnYDjVVQij7aoQV`) con `dueno_chat_id`, `nombre_negocio`, `hora_resumen`.

**Recursos creados**
- `clientes`: `6cstAztCCZ2dwlr5`
- `envios`: `3n86UxSky56uR8Ai`
- `config`: `UBnYDjVVQij7aoQV`
- `conversaciones`: `6nwqUQjjmN40HClR` (`chat_id`, `nombre`, `accion`, `created_at`, `cliente_id`, `estado`, `mensaje_id`)
- `citas`: `zesWyJdC5ADqb28X` (`cliente_id`, `chat_id`, `nombre`, `fecha`, `hora_inicio`, `hora_fin`, `duracion_min`, `servicio`, `estado`, `origen`, `created_at`, `recordatorio_24h`, `recordatorio_2h`, `aviso_asistencia`)
- `resenas`: `N8Lqm52p42Ve9SO1` (`cita_id`, `cliente_id`, `chat_id`, `nombre`, `calificacion`, `created_at`)

### 1.5.2 Workflow

- [x] Validación previa: `chat_id` no vacío, `frecuencia_dias > 0`, `acepta_recordatorios = true`.
- [x] Registrar envíos exitosos en `envios` (incluye `nombre`).
- [x] Registrar errores en `envios` desde la rama de error del nodo Telegram.
- [x] Enviar resumen al dueño al terminar el lote (solo enviados, sin duplicados).
- [x] Activar **Retry On Fail** en el nodo Telegram (3 intentos, 5 s).
- [x] Alerta por Telegram al dueño cuando falla un envío.
- [x] Configurar **Error Workflow** para fallos no controlados (`Alertas de error`, enlazado en `settings.errorWorkflow`).
- [x] Idempotencia: índice único `ux_envios_cliente_tipo_dia` en `envios(cliente_id, tipo, date(enviado_at))` para recordatorios/reactivaciones; el test bloquea duplicados.
- [ ] Sacar el texto del mensaje a plantilla configurable.
- [x] Excluir `es_prueba = true` de los envíos reales (o enviarlos a un chat de pruebas).
- [x] Fijar zona horaria `America/Lima` en el workflow.

### 1.5.3 Casos de prueba preparados (histórico 2026-11-04)

> Estos casos fueron de la fase 1 y ya no están en la base. La data actual es demo (`scripts/seed-mvp.js`).

| id | Caso | Esperado |
|---|---|---|
| 1 | Cliente demo, sin frecuencia | Omitido |
| 2 | Fabiana, sin frecuencia | Omitido |
| 3 | Vencido 30 días | Envía, próximo = +30 |
| 4 | Vence hoy 21 días | Envía, próximo = +21 |
| 5 | Ya enviado hoy | Omitido |
| 6 | Opt-out (`acepta_recordatorios = false`) | Omitido |
| 7 | Frecuencia 0 | Omitido |
| 8 | Sin `chat_id` | Omitido |
| 9 | `chat_id` inválido (`123456`) | Falla, se registra en `envios` y alerta al dueño |

### 1.5.4 Operación

- [x] Documentar backup y restore del volumen `n8n_data`.
- [x] Actualizar `readme.md` con el procedimiento final.
- [x] Definir criterio de aceptación de la fase 1.5.
- [x] Resetear los casos de prueba para repetir validaciones.

**Criterio de aceptación:** ejecutar dos veces el workflow el mismo día no duplica mensajes; cada envío queda registrado en `envios`; un error de Telegram no rompe la ejecución y genera alerta; un cliente con `acepta_recordatorios = false` no recibe nada.

---

## Fase 2 — Conversación entrante (CTA real)

- [x] Auto-registro de clientes con el primer mensaje o `/start` (Telegram Trigger → upsert en `clientes` → bienvenida).
- [x] Publicar el trigger y convivir con la regla de un solo webhook por bot.
- [x] Re-registrar el webhook cuando cambia la URL del túnel (verificado con `getWebhookInfo`).
- [ ] Túnel con dominio estable (named tunnel) para producción. Diferido hasta tener dominio.
- [x] Unificar el bot en un solo workflow "Bot Telegram" (mensajes + callback queries) para respetar el único webhook por bot.
- [x] Agregar botones inline al recordatorio (Sí / Más tarde / No), incluyendo el `id` del cliente en el `callback_data`.
- [x] Al "Sí": notificar al dueño y reprogramar +30 días mientras se contacta manualmente.
- [x] Al "Más tarde": reprogramar `proximo_recordatorio` +7 días.
- [x] Al "No": reprogramar +7 días. **No se da de baja ni se elimina al cliente.**
- [x] Al "No recibir más": `acepta_recordatorios = false`; detiene Segunda/Reactivacion sin borrar al cliente.
- [x] Responder `answerCallbackQuery` para quitar el spinner del botón.
- [x] Tabla `conversaciones` (`chat_id`, `nombre`, `accion`, `created_at`).
- [x] Timeout: mensajes de recompra sin respuesta después de 48 h se marcan en `conversaciones` (`accion = sin_respuesta`, `estado = seguimiento`) y se avisan al dueño desde el workflow **"Seguimiento"**.
- [x] Manejar respuestas tardías: si el callback llega después de 48 h, la notificación al dueño se marca como `(respuesta tardía)`.
- [ ] Requisito: URL HTTPS estable (VPS o dominio propio). Diferido a producción.

**Criterio de aceptación:** el cliente pulsa un botón, el flujo actualiza la fecha según la acción, registra la conversación y notifica al dueño, sin dar de baja al cliente.

---

## Brechas detectadas (revisión 2026-11-06)

### Alta prioridad (UX y correctitud)

- [x] **No reenviar bienvenida a clientes existentes.** `Buscar cliente` + `Cliente existe` separan cliente nuevo de existente; solo el nuevo recibe bienvenida.
- [x] **No sobrescribir `acepta_recordatorios` ni `es_prueba`** de clientes existentes: el upsert solo corre en la rama de cliente nuevo.
- [x] **Quitar la atribución de n8n** en mensajes al cliente (`appendAttribution = false`).
- [x] **Desactivar los botones después de responder.** `Editar mensaje` hace `editMessageText` con `replyMarkup = none`.
- [x] **Persistir la intención de cita.** `conversaciones.estado = pendiente` para "Sí"; el resto queda `informativo`.
- [x] **Manejar texto libre.** Si un cliente existente escribe "sí", "no", "luego", etc., se le indica usar los botones.
- [x] **Corregir acentos y redacción** en los textos al cliente.

### Media prioridad (robustez y operación)

- [x] **Error Workflow para el bot y los recordatorios.** Workflow `Alertas de error` enlazado en `settings.errorWorkflow`.
- [x] **Idempotencia fuerte del recordatorio** ante ejecuciones concurrentes o fallo después del envío: índice único en `envios` por cliente/tipo/día.
- [x] **Resumen diario que siempre corra**, incluso con 0 enviados o fallos, leyendo `envios` y `conversaciones`.
- [x] **Agregar `cliente_id`, `estado` y `mensaje_id` a `conversaciones`** para trazabilidad completa.
- [x] **Mover `Answer callback` antes del Code** para que el spinner se quite aunque el Code falle.
- [x] **Sacar dueño y negocio de los nodos.** Se usan `DUENO_CHAT_ID` y `NOMBRE_NEGOCIO` desde `.env` con `$env`.
- [x] **Datos demo separados**: 10 clientes con chats `test-*`; purgar antes de producción.
- [x] **Script de reconexión + re-registro del webhook** (`scripts/reconnect-tunnel.ps1`).
- [x] **Índice único parcial en `citas`** para bloquear doble reserva (`ux_citas_franja_confirmada`).
- [ ] **Túnel con dominio estable** (named tunnel) para producción.

### Baja prioridad / futuro

- [ ] Rate limiting del auto-registro para evitar spam.
- [ ] Guardar consentimiento (`acepta_desde`) y origen del cliente.
- [ ] WhatsApp (fase 5).

---

## Fase 3 — Agenda real

### Decisiones cerradas

- [x] Confirmación automática de horarios libres; el dueño puede rechazar.
- [x] Un barbero, una cita por franja de 30 min.
- [x] Horario 14:00–22:00, franjas de 30 min.
- [x] Próximos 7 días; horarios vencidos del día se bloquean con gracia de 15 min.
- [x] Un solo servicio base de 30 min (`Corte`).
- [x] El dueño gestiona por botones de Telegram.
- [x] Cierre diario 22:15 con Realizada / No asistió.
- [x] El próximo recordatorio se programa al marcar Realizada.
- [x] Si el dueño rechaza, el cliente elige otro horario.

### Implementación

- [x] Tabla `citas` (`cliente_id`, `chat_id`, `nombre`, `fecha`, `hora_inicio`, `hora_fin`, `duracion_min`, `servicio`, `estado`, `origen`, `created_at`).
- [x] Flujo cliente: Sí → fechas → horarios → cita confirmada. Acepta fecha escrita (`YYYY-MM-DD` o `dd/mm`) además de los botones.
- [x] Registro de intención y actualización a `agendada`.
- [x] Notificación al dueño con botón Rechazar.
- [x] Rechazo: cita cancelada y el cliente recibe nuevas fechas.
- [x] Cierre diario 22:15 con botones Realizada / No asistió (workflow "Cierre del dia").
- [x] Al marcar Realizada, actualizar `ultimo_servicio` y `proximo_recordatorio`.
- [x] Aviso de asistencia a la hora de la cita (workflow "Aviso de asistencia" cada 10 min), además del cierre 22:15.
- [x] `/agenda` con **Pendientes** y **Métricas** (realizadas, no-show, tasa y próximas citas).
- [x] Comando `/agenda` con menú Hoy / Semana y listado de citas para el dueño.
- [x] Comando `/consulta`, `/micita` o `/start` para el cliente: muestra su próxima cita, estadísticas (última visita, servicios, canceladas, no-show, frecuencia, cliente desde) y permite cancelar, reprogramar o agendar.
- [x] Comando `/ayuda` con solo comandos de cliente; `/agenda` queda oculto para clientes.
- [x] Evitar varias citas activas por cliente: bloquea al pulsar Agendar/Nueva cita (no al final), oculta el botón cuando ya hay cita y sugiere `/consulta`.
- [x] Agenda demo fresca (citas de hoy/mañana) y logs de prueba limpios.
- [x] Tarea `n8n-tunnel-watchdog` (solo barbería) creada cada 5 min; **actualmente desactivada**. Delsya usa el watchdog parametrizado.
- [x] Teclado de horarios **estático** 14:00–21:30; si la franja está ocupada, responde "ocupado".
- [x] Teclado de fechas marca **🔴 Completo** cuando el día no tiene franjas libres.
- [x] Script `seed-full-day.js` para probar el indicador y limpiar con `--cleanup`.
- [x] Índice único parcial `ux_citas_franja_confirmada` y salida de error de `Crear cita` hacia "horario ocupado".
- [ ] Filtrado dinámico de franjas libres (revertido por inestabilidad del teclado dinámico en Telegram).
- [x] `/agenda` con **Mes** (resumen del mes actual) y **Historial** (12 meses estáticos con detalle por mes).
- [x] Reprogramar/cancelar desde el cliente (botones en el aviso de 24 h).
- [x] Recordatorios 24 h y 2 h antes (workflow "Recordatorios de cita" cada 15 min, flags `recordatorio_24h`/`recordatorio_2h`).
- [x] Estado `no_asistio` desde el cierre diario.
- [x] Métricas de no-show y tasa de asistencia en `/agenda`. Pendiente: métricas por profesional si se agrega esa dimensión.
- [ ] Tabla `servicios` con duración/precio/frecuencia.
- [ ] Integración Google Calendar o Cal.com (opcional).

**Criterio de aceptación:** el cliente reserva un horario libre y el dueño puede confirmar la realización desde Telegram.

---

## Fase 4 — CRM y campañas

- [x] Reactivación de clientes sin servicio hace 60/90 días (workflow "Reactivacion", diario 10:30, botones Sí agendar / Más tarde / No por ahora / No recibir más y log en `envios`).
- [x] Seguimiento de "Más tarde" a los 7 días (workflow "Segunda", 09:00): mensaje al cliente y resumen al dueño.
- [x] Confirmación de asistencia con **Sí asistiré** y opt-out **No recibir más**.
- [x] "No por ahora" y "Más tarde" reprograman a 7 días.
- [ ] Mensaje de cumpleaños.
- [x] Seguimiento post-servicio y solicitud de reseña (1–5) con promedio en `/agenda → Métricas`.
- [ ] Frecuencia distinta por tipo de servicio.
- [ ] Segmentación por servicio o profesional.
- [ ] Historial de servicios por cliente.

**Criterio de aceptación:** campañas segmentadas ejecutadas sin duplicados y con métricas de respuesta.

---

## Fase 5 — Producción 24/7 y multicanal

- [ ] VPS pequeño + dominio + Caddy/Let's Encrypt, o n8n Cloud. **Bloqueante para un cliente que paga; Quick Tunnel solo demo.**
- [ ] Postgres en lugar de SQLite si hay varios workflows o volumen.
- [ ] Multi-negocio: `negocio_id` en tablas, configuración en BD y aislamiento por cliente.
- [x] Backup automático local de base + config (workflow `Backup n8n`, retención 7).
- [ ] Copia del backup fuera del disco y backup del volumen completo. Recomendado antes del primer cliente que paga; sin cliente/VPS, el backup local alcanza para demo.
- [x] Backup manual parametrizado por contenedor (`backup-n8n.ps1 -Container`) y carpeta separada `backups/delsya/`.
- [ ] Restore de Delsya probado con `restore-n8n.ps1 -Container n8n-delsya`.
- [ ] Monitoreo de disponibilidad y alertas de caída.
- [ ] Gestión de secretos y rotación de tokens.
- [ ] Evaluar WhatsApp Cloud API (Meta) o Twilio como canal principal en Perú.
- [ ] Opt-in, plantillas aprobadas y cumplimiento para WhatsApp.
- [ ] Modo queue con workers si crece el volumen.

**Criterio de aceptación:** el sistema opera sin la PC encendida, con URL estable y respaldo recuperable.

---

## Fase 6 — Analítica e IA

- [ ] Panel de KPIs: enviados, tasa de respuesta, citas generadas, no-show, retención.
- [ ] Clasificación de respuestas libres con IA.
- [ ] Sugerencia de horarios según historial.
- [ ] Multi-sede y roles (dueño, recepcionista, barbero).

**Criterio de aceptación:** decisiones del negocio basadas en métricas y respuestas clasificadas automáticamente.

---

## Orden recomendado

1. Fases 1, 1.5, 2 y 3 — cerradas.
2. Robustez: idempotencia y backup automático listos; falta copia fuera del disco y limpieza de demo.
3. Producción 24/7: VPS + dominio + HTTPS (o n8n Cloud).
4. Fase 4: cumpleaños, frecuencia por servicio, historial de servicios.
5. Fase 5/6: WhatsApp, panel de KPIs e IA.

## Decisiones pendientes

- [ ] Canal final: Telegram (aprendizaje) vs WhatsApp (clientes reales).
- [ ] Hosting 24/7: VPS propio vs n8n Cloud.
- [ ] Multi-negocio ahora vs una instancia por cliente; recomendación: una instancia por cliente hasta validar 3–5 negocios.
- [ ] Fuente de datos definitiva: Data Table vs Google Sheets.
- [ ] Nivel de automatización de la agenda: manual (dueño confirma) vs automática.
- [x] Qué hacer cuando el cliente pulsa "Sí": se pide fecha y horario en el chat y se crea la cita.
- [ ] Mantener el teclado estático o reintentar el dinámico de franjas libres.
- [ ] Horario del primer cliente: 14:00–22:00 (MVP) vs ajuste de `Enviar horarios` para otro horario.
- [ ] Limpiar la data demo antes de operar con un cliente real: barbería 60/10 (`test-*`) y Delsya 120/20 (`test-delsya-*`).
