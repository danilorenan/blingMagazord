#!/usr/bin/env sh
set -eu

BACKUP_FILE="${1:-}"
PHRASE="${2:-}"
if [ -z "$BACKUP_FILE" ] || [ "$PHRASE" != "I_UNDERSTAND_THIS_RESTORES_DATABASE" ]; then
  echo "Restore blocked. Usage: restore-postgres.sh <backup-file> I_UNDERSTAND_THIS_RESTORES_DATABASE" >&2
  exit 2
fi

if [ ! -s "$BACKUP_FILE" ]; then
  echo "Backup file missing or empty." >&2
  exit 3
fi

CONTAINER_NAME="${BACKUP_POSTGRES_CONTAINER_NAME:-bling-magazord-postgres}"
DATABASE="${BACKUP_POSTGRES_DATABASE:-bling_magazord}"
USER_NAME="${BACKUP_POSTGRES_USER:-postgres}"

docker exec -i "$CONTAINER_NAME" pg_restore -U "$USER_NAME" -d "$DATABASE" --clean --if-exists < "$BACKUP_FILE"
echo "Restore completed. Run npx prisma migrate status and application health checks."
