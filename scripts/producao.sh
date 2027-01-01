# Funções comuns dos scripts de produção. Não é para rodar sozinho.
RAIZ=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
ARQUIVO_ENV=${ARQUIVO_ENV:-$RAIZ/.env.producao}

if [[ ! -f $ARQUIVO_ENV ]]; then
  echo "Não encontrei $ARQUIVO_ENV (veja docs/PUBLICACAO.md)." >&2
  exit 1
fi

compose() {
  docker compose --env-file "$ARQUIVO_ENV" -f "$RAIZ/docker-compose.producao.yml" "$@"
}

# Cliente do MySQL dentro do container. A senha sai do ambiente do próprio
# container: não aparece em linha de comando nenhuma.
no_mysql() {
  compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec "$0" -u root "$@"' "$@"
}
