#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
backup_root="$(docker compose config --format json | python3 -c 'import json,pathlib,sys; cfg=json.load(sys.stdin); print(pathlib.Path(next(v["source"] for v in cfg["services"]["backup"]["volumes"] if v["target"]=="/app/backups")).parent)')"
backup_dir="$backup_root"
mkdir -p "$backup_dir"
backup_file="$backup_dir/sgancia-$(date -u +%Y%m%dT%H%M%SZ)-${RANDOM}.sgb"
temporary="${backup_file}.partial"
trap 'rm -f "$temporary"' EXIT
docker compose exec -T db pg_dump -U sgancia -Fc sgancia | docker compose run --rm --no-deps -T api python -m app.attachment_backup pack | docker compose run --rm --no-deps -T api python -m app.backup encrypt > "$temporary"
mv "$temporary" "$backup_file"
printf 'Backup cifrato creato: %s\n' "$backup_file"
