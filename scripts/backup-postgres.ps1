param(
  [switch]$ConfirmBackup,
  [string]$BackupDir = ".\backups",
  [string]$ContainerName = "bling-magazord-postgres",
  [string]$Database = "bling_magazord",
  [string]$User = "postgres",
  [string]$Prefix = "bling-magazord"
)

$ErrorActionPreference = "Stop"

if (-not $ConfirmBackup) {
  Write-Error "Backup blocked. Re-run with -ConfirmBackup."
  exit 2
}

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupFile = Join-Path $BackupDir "$Prefix-$timestamp.dump"

Write-Host "Creating PostgreSQL backup in $backupFile"
docker exec $ContainerName pg_dump -U $User -d $Database -Fc | Set-Content -Encoding Byte -Path $backupFile

$file = Get-Item $backupFile
if ($file.Length -le 0) {
  Write-Error "Backup file was created but is empty."
  exit 3
}

Write-Host "Backup completed. SizeBytes=$($file.Length)"
