#!/usr/bin/env bash
# Backup do banco de produção em backups/ (ou em PASTA_BACKUPS).
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/producao.sh"

umask 077
pasta=${PASTA_BACKUPS:-$RAIZ/backups}
mkdir -p "$pasta"
destino=$pasta/financeiro-$(date +%Y%m%d-%H%M%S).sql.gz
parcial=$destino.parcial
trap 'rm -f "$parcial"' EXIT

no_mysql mysqldump --single-transaction --skip-triggers --no-tablespaces \
  --set-gtid-purged=OFF --default-character-set=utf8mb4 financeiro < /dev/null | gzip > "$parcial"

# O mysqldump só escreve esta linha quando termina
if ! gzip -dc "$parcial" | tail -n 1 | grep -q '^-- Dump completed'; then
  echo 'Backup incompleto. Nada foi gravado.' >&2
  exit 1
fi
mv "$parcial" "$destino"
echo "$destino"
