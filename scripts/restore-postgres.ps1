param(
  [Parameter(Mandatory = $true)]
  [string]$BackupFile,
  [switch]$ConfirmRestore,
  [string]$ConfirmationPhrase = "",
  [string]$ContainerName = "bling-magazord-postgres",
  [string]$Database = "bling_magazord",
  [string]$User = "postgres"
)

$ErrorActionPreference = "Stop"
$requiredPhrase = "I_UNDERSTAND_THIS_RESTORES_DATABASE"

if (-not $ConfirmRestore -or $ConfirmationPhrase -ne $requiredPhrase) {
  Write-Error "Restore blocked. Re-run with -ConfirmRestore -ConfirmationPhrase `"$requiredPhrase`"."
  exit 2
}

if (-not (Test-Path -LiteralPath $BackupFile)) {
  Write-Error "Backup file not found."
  exit 3
}

$file = Get-Item -LiteralPath $BackupFile
if ($file.Length -le 0) {
  Write-Error "Backup file is empty."
  exit 4
}

Write-Host "Restoring PostgreSQL backup from $BackupFile"
Get-Content -Encoding Byte -Path $BackupFile | docker exec -i $ContainerName pg_restore -U $User -d $Database --clean --if-exists
Write-Host "Restore completed. Run npx prisma migrate status and application health checks."
