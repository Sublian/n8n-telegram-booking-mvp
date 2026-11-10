$ErrorActionPreference = 'Stop'

$script = Join-Path $PSScriptRoot 'backup-n8n.ps1'
$action = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$script`""
$trigger = New-ScheduledTaskTrigger -Daily -At 23:00

Register-ScheduledTask -TaskName 'n8n-backup' -Action $action -Trigger $trigger `
  -Description 'Backup diario de n8n (base + config)' -Force | Out-Null

Write-Host "Tarea 'n8n-backup' creada para todos los días a las 23:00." -ForegroundColor Green
Write-Host "Puedes probarla con: Start-ScheduledTask -TaskName 'n8n-backup'" -ForegroundColor Yellow
