#!/usr/bin/env sh
set -eu

if [ "${1:-}" != "--confirm-backup" ]; then
  echo "Backup blocked. Re-run with --confirm-backup." >&2
  exit 2
fi

BACKUP_DIR="${BACKUP_DIR:-./backups}"
CONTAINER_NAME="${BACKUP_POSTGRES_CONTAINER_NAME:-bling-magazord-postgres}"
DATABASE="${BACKUP_POSTGRES_DATABASE:-bling_magazord}"
USER_NAME="${BACKUP_POSTGRES_USER:-postgres}"
PREFIX="${BACKUP_FILENAME_PREFIX:-bling-magazord}"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_FILE="$BACKUP_DIR/$PREFIX-$TIMESTAMP.dump"

mkdir -p "$BACKUP_DIR"
docker exec "$CONTAINER_NAME" pg_dump -U "$USER_NAME" -d "$DATABASE" -Fc > "$BACKUP_FILE"
test -s "$BACKUP_FILE"
echo "Backup completed: $BACKUP_FILE"
