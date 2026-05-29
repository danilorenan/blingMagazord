#!/usr/bin/env sh
set -eu

BACKUP_FILE="${1:-}"
if [ -z "$BACKUP_FILE" ] || [ ! -s "$BACKUP_FILE" ]; then
  echo "Backup file missing or empty." >&2
  exit 2
fi

echo "Backup file exists and is non-empty: $BACKUP_FILE"
echo "No restore was executed."
