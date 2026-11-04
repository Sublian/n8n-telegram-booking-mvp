Sí, es totalmente posible y es una excelente forma de aprender. Puedes ejecutar n8n en Docker en tu computadora, con acceso normal a Internet; el contenedor podrá consultar la API de Telegram y enviar mensajes sin necesidad de exponer tu PC a Internet. [docs.n8n](https://docs.n8n.io/deploy/host-n8n/install-options/install-with-docker)

## Cómo funciona con Telegram

Para **enviar mensajes**, n8n solo necesita salida a Internet hacia la API de Telegram; no requiere abrir puertos ni tener dominio.

Para **recibir mensajes** con el **Telegram Trigger**, n8n puede usar *polling*: el contenedor consulta periódicamente a Telegram si hay mensajes nuevos. Esto es ideal para un MVP local porque no necesitas HTTPS, dominio público ni configurar un túnel. [docs.n8n](https://docs.n8n.io/integrations/builtin/trigger-nodes/n8n-nodes-base.telegramtrigger)

## Instalación rápida

Si ya tienes Docker instalado, ejecuta:

```bash
docker volume create n8n_data

docker run -d --name n8n \
  -p 5678:5678 \
  -e GENERIC_TIMEZONE="America/Lima" \
  -e TZ="America/Lima" \
  -e N8N_ENFORCE_SETTINGS_FILE_PERMISSIONS=true \
  -v n8n_data:/home/node/.n8n \
  docker.n8n.io/n8nio/n8n
```

Luego abre:

```text
http://localhost:5678
```

El volumen `n8n_data` guarda tus workflows, credenciales y ejecuciones, de modo que no se pierdan al reiniciar o actualizar el contenedor. [docs.n8n](https://docs.n8n.io/deploy/host-n8n/install-options/install-with-docker)

## Docker Compose recomendado

Crea una carpeta, por ejemplo `n8n-local`, y dentro un archivo `docker-compose.yml`:

```yaml
services:
  n8n:
    image: docker.n8n.io/n8nio/n8n
    container_name: n8n
    restart: unless-stopped
    ports:
      - "5678:5678"
    environment:
      - GENERIC_TIMEZONE=America/Lima
      - TZ=America/Lima
      - N8N_ENFORCE_SETTINGS_FILE_PERMISSIONS=true
      - N8N_RUNNERS_ENABLED=true
    volumes:
      - n8n_data:/home/node/.n8n

volumes:
  n8n_data:
```

Inícialo con:

```bash
docker compose up -d
```

Para ver los registros:

```bash
docker logs -f n8n
```

Para detenerlo:

```bash
docker compose down
```

Esta es la modalidad recomendada por n8n para despliegues con Docker Compose; el volumen persistente es importante para conservar tu trabajo. [docs.n8n](https://docs.n8n.io/deploy/host-n8n/install-options/install-with-docker)

## Conectar tu bot

1. En n8n, ve a **Credentials → Add credential → Telegram API**.
2. Pega el **Access Token** que te dio BotFather.
3. Guarda la credencial.
4. Crea un workflow y añade un nodo **Telegram Trigger**.
5. En el trigger, selecciona la credencial y activa la opción de actualizaciones de mensajes.
6. Envía `/start` a tu bot desde Telegram.
7. Ejecuta el workflow en modo prueba: deberías ver el mensaje entrante, incluido el `chat.id`, que usarás para responderle. [docs.n8n](https://docs.n8n.io/integrations/builtin/trigger-nodes/n8n-nodes-base.telegramtrigger)

## Prueba mínima

Crea este flujo de dos nodos:

```text
Telegram Trigger → Telegram → Send Message
```

Configura el nodo de envío así:

- **Chat ID:** usa una expresión como `{{ $json.message.chat.id }}`
- **Text:** `¡Hola! Tu bot n8n local está funcionando ✅`

Cuando escribas `/start` al bot, debería responderte automáticamente. El nodo Telegram de n8n usa la operación `sendMessage` y requiere la credencial del bot más el Chat ID destino. 

## Para tu MVP de recordatorios

Una vez validado el envío, tu flujo local puede ser:

```text
Schedule Trigger
→ Google Sheets: Read Rows
→ Code / Filter: clientes con servicio vencido
→ Loop Over Items
→ Telegram: Send Message
→ Google Sheets: Update Row
```

No necesitas que tu computadora esté encendida las 24 horas para aprender; puedes ejecutar el flujo manualmente con **Execute Workflow** o usar el Schedule Trigger mientras tengas Docker corriendo. Más adelante, si quieres recordatorios automáticos aunque apagues la PC, puedes migrar el mismo `docker-compose.yml` a un VPS pequeño. [docs.n8n](https://docs.n8n.io/deploy/host-n8n/install-options/install-with-docker)

## Seguridad básica

- No pegues el token del bot directamente en nodos ni lo compartas; guárdalo solo en **Credentials**. [github](https://github.com/funcodingdev/n8n-docs-i18n/blob/main/docs/integrations/builtin/credentials/telegram.md)
- Mantén n8n escuchando solo en `localhost:5678`; no publiques el puerto en Internet para este MVP.
- Usa una hoja de Google de prueba con datos ficticios antes de cargar clientes reales.
- Haz copia del volumen `n8n_data` o exporta los workflows desde n8n periódicamente. [docs.n8n](https://docs.n8n.io/deploy/host-n8n/install-options/install-with-docker)