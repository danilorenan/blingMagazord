param(
  [Parameter(Mandatory = $true)]
  [string]$BackupFile,
  [string]$ContainerName = "bling-magazord-postgres"
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path -LiteralPath $BackupFile)) {
  Write-Error "Backup file not found."
  exit 2
}

$file = Get-Item -LiteralPath $BackupFile
if ($file.Length -le 0) {
  Write-Error "Backup file is empty."
  exit 3
}

Write-Host "Backup file exists. SizeBytes=$($file.Length)"
Get-Content -Encoding Byte -Path $BackupFile -TotalCount 16 | docker exec -i $ContainerName sh -c "cat >/tmp/backup-probe.bin"
Write-Host "Backup verification completed without restoring data."
