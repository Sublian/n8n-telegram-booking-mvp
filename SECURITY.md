# Security Policy

## Alcance

Este repositorio es una demo de automatización con n8n y Telegram. No contiene credenciales, bases de datos reales, backups ni tokens. Los datos de demostración son ficticios.

## Reportar una vulnerabilidad

No abras un issue público con tokens, datos personales, bases de datos o capturas de conversaciones.

Usa **GitHub Security Advisories**:

1. Entra a la pestaña **Security** del repositorio.
2. Elige **Report a vulnerability**.
3. Describe el impacto y los pasos para reproducirlo sin incluir secretos reales.

Si el reporte privado no está disponible, contacta al mantenedor desde su perfil de GitHub y acuerda un canal privado.

## Buenas prácticas del proyecto

- Los tokens de Telegram viven únicamente en **Credentials** de n8n.
- `.env`, `backups/`, `logs/` y las bases SQLite están fuera de Git.
- Los backups incluyen la clave de cifrado de n8n: trátalos como material sensible.
- Antes de publicar cambios, ejecuta:

```powershell
node scripts/validate-repo.js
```

- No incluyas datos de clientes reales, capturas con chats, URLs privadas ni tokens en issues, PRs o documentación.

## Versiones

La rama `main` es la única versión mantenida de esta demo.
