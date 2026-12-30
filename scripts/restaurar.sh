#!/usr/bin/env bash
# Restaura um backup.
#   scripts/restaurar.sh --testar ARQUIVO   carrega num banco descartável e o apaga
#   scripts/restaurar.sh ARQUIVO            SUBSTITUI o banco de produção
#
# O arquivo é sempre carregado num banco temporário, por um usuário do MySQL que
# só tem acesso a ele: nada no arquivo alcança outro banco. A produção só é
# trocada depois de o arquivo carregar por completo.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/producao.sh"

testar=
if [[ ${1:-} == --testar ]]; then
  testar=1
  shift
fi
if [[ $# -ne 1 || ! -f $1 ]]; then
  echo 'Uso: scripts/restaurar.sh [--testar] backups/ARQUIVO.sql.gz' >&2
  exit 1
fi
arquivo=$1

reprovar() {
  echo "${testar:+REPROVADO: }$1" >&2
  exit 1
}

gzip -t "$arquivo" || reprovar 'Arquivo corrompido. Nada foi alterado.'
[[ $(gzip -dc "$arquivo" | tail -n 1) == '-- Dump completed'* ]] ||
  reprovar 'Backup incompleto. Nada foi alterado.'

# Os backups deste app só têm tabelas, de um banco só
inicio='^[[:space:]]*(/\*![0-9]*[[:space:]]*)?'
proibidas=$(gzip -dc "$arquivo" |
  grep -aEi "$inicio(use[^a-z0-9_]|(create|drop|alter)[^a-z0-9_]+(database|schema)|create|\\\\[!u.]|system[[:space:]])" |
  grep -caEiv "$inicio(create[[:space:]]+table[[:space:]])" || true)
[[ $proibidas == 0 ]] ||
  reprovar 'O arquivo troca ou cria banco, ou tem algo além de tabelas. Nada foi alterado.'

# Sem "< /dev/null", o docker compose exec engole o que a pessoa digita
sql() { no_mysql mysql --default-character-set=utf8mb4 "$@" < /dev/null; }

# Sem "_" no nome, que no GRANT valeria como curinga
sufixo=$(date +%s)$$
temporario=restauracao$sufixo
antigo=anterior$sufixo
usuario=restaura$$
senha=$(od -An -N24 -tx1 /dev/urandom | tr -d ' \n')

fase=carregando
seguranca=

encerrar() {
  local status=$?
  trap - EXIT
  if ! sql -e "DROP USER IF EXISTS '$usuario'@'localhost'; DROP DATABASE IF EXISTS $temporario"; then
    echo "Aviso: não consegui apagar o banco $temporario e o usuário $usuario." >&2
  fi
  [[ $status -eq 0 ]] && exit 0

  echo >&2
  if [[ $testar ]]; then
    echo 'REPROVADO: este backup NÃO pôde ser restaurado.' >&2
  elif [[ $fase == carregando ]]; then
    echo 'A restauração falhou. A produção não foi alterada.' >&2
  elif [[ $fase == parado ]]; then
    echo 'A restauração falhou antes da troca. Os dados não mudaram. Para subir o app:' >&2
    echo '  docker compose --env-file .env.producao -f docker-compose.producao.yml up -d app' >&2
  else
    echo 'A restauração falhou durante ou depois da troca dos dados.' >&2
    echo "Backup de como estava antes: $seguranca" >&2
    echo "Para voltar:  scripts/restaurar.sh '$seguranca'" >&2
    echo "Os dados anteriores podem estar no banco $antigo, que não é apagado sozinho." >&2
  fi
  exit "$status"
}
trap encerrar EXIT

no_mysql mysql <<SQL
CREATE DATABASE $temporario;
CREATE USER '$usuario'@'localhost' IDENTIFIED BY '$senha';
GRANT ALL ON $temporario.* TO '$usuario'@'localhost';
SQL

# --binary-mode desliga os comandos do cliente (como o que roda programas).
# A senha vai pelo ambiente, fora da linha de comando.
gzip -dc "$arquivo" | MYSQL_PWD=$senha compose exec -T -e MYSQL_PWD mysql \
  mysql -u "$usuario" --binary-mode --one-database --default-character-set=utf8mb4 "$temporario"

tabelas=$(sql -N "$temporario" -e 'SHOW TABLES')
for obrigatoria in _prisma_migrations casas usuarios; do
  grep -qx "$obrigatoria" <<< "$tabelas" || reprovar "Falta a tabela $obrigatoria no backup."
done

if [[ $testar ]]; then
  echo 'Linhas por tabela no backup:'
  for tabela in $tabelas; do
    linhas=$(sql -N "$temporario" -e "SELECT COUNT(*) FROM $tabela")
    printf '  %-22s %s\n' "$tabela" "$linhas"
  done
  echo 'APROVADO: o backup carregou por completo. O banco de produção não foi tocado.'
  exit 0
fi

# Sessões encerradas depois do backup não podem voltar a valer. Backups antigos
# podem não ter a tabela.
if grep -qx sessoes <<< "$tabelas"; then
  sql "$temporario" -e 'DELETE FROM sessoes'
fi

echo "Isto apaga os dados atuais da produção e volta para os de $arquivo."
read -r -p 'Digite RESTAURAR para continuar: ' resposta
if [[ $resposta != RESTAURAR ]]; then
  echo 'Cancelado. Nada foi alterado.'
  exit 0
fi

fase=parado
compose stop app
echo 'Antes, um backup do estado atual:'
seguranca=$("$RAIZ/scripts/backup.sh")
echo "$seguranca"

# Um único RENAME TABLE: ou todas as tabelas são trocadas, ou nenhuma
trocas=()
atuais=$(sql -N financeiro -e 'SHOW TABLES')
for tabela in $atuais; do trocas+=("financeiro.$tabela TO $antigo.$tabela"); done
for tabela in $tabelas; do trocas+=("$temporario.$tabela TO financeiro.$tabela"); done
sql -e "CREATE DATABASE $antigo"
fase=trocando
sql -e "RENAME TABLE $(IFS=,; echo "${trocas[*]}")"

# Aplica migrações mais novas que o backup e sobe o app
compose up -d --wait app
sql -e "DROP DATABASE $antigo"
echo 'Restaurado. Todos precisam entrar de novo.'
