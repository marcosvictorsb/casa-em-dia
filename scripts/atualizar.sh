#!/usr/bin/env bash
# Publica o que está na main do GitHub. Chamado pelo systemd a cada push
# (docker/systemd/) ou à mão.
#   scripts/atualizar.sh            não faz nada se já estiver atualizado
#   scripts/atualizar.sh --forcar   compila e sobe mesmo assim
set -euo pipefail

# Para o aviso no Discord
MOTIVO=
VERSAO=
ALVO=
ENVIAR_AVISO=1

avisar_resultado() {
  local codigo=$? duracao texto= link app
  [[ -n $ENVIAR_AVISO ]] || return 0
  duracao="$((SECONDS / 60)) min $((SECONDS % 60)) s"
  if [[ -n $VERSAO ]]; then
    link=$(link_do_commit "$ALVO")
    texto="**Versão:** \`${ALVO:0:7}\` ${VERSAO}"$'\n'
    [[ -z $link ]] || texto+="[Ver o que mudou]($link)"$'\n'
  fi

  if ((codigo == 0)); then
    app=$(do_env PROD_APP_ORIGIN) || app=
    texto+="**Duração:** $duracao"$'\n\n'"Tudo no ar e respondendo. Boas contas! 💰"
    [[ -z $app ]] || texto+=$'\n'"[Abrir o app]($app)"
    notificar '🏠✅ Casa em Dia atualizada' 3066993 "$texto"
  else
    texto+="**O que houve:** ${MOTIVO:-um comando falhou no meio da atualização.}"$'\n\n'
    texto+="Para investigar, no servidor:"$'\n'"\`journalctl -u casa-em-dia-atualizar -n 50\`"
    notificar '🚨 Casa em Dia: a atualização falhou' 15158332 "$texto"
  fi
}

parar() {
  MOTIVO=$1
  echo "Atualização interrompida: $1" >&2
  exit 1
}

# O build copia a pasta de trabalho: só pode haver nela o que está commitado
exigir_pasta_limpa() {
  local pendentes
  pendentes=$(git status --porcelain --untracked-files=all)
  [[ -z $pendentes ]] && return 0
  echo "$pendentes" >&2
  parar "$1"
}

esperar_saude() {
  local limite=$((SECONDS + ${LIMITE_SAUDE:-180})) id
  while ((SECONDS < limite)); do
    id=$(compose ps -q app) || id=
    if [[ $id && $(docker inspect -f '{{.State.Health.Status}}' "$id" || true) == healthy ]]; then
      return 0
    fi
    sleep 2
  done
  return 1
}

# Tudo numa função, chamada na última linha: o merge pode trocar este arquivo no
# meio da execução, e assim o bash já o leu por inteiro.
atualizar() {
  cd "$(dirname "${BASH_SOURCE[0]}")/.."

  # Antes de tudo: se algo abaixo falhar, o systemd não repete sem fim, e um push
  # durante a execução cria outro aviso. O conteúdo não é lido (vem do container).
  rm -rf avisos/push

  local forcar=
  case "$#:${1:-}" in
    0:) ;;
    1:--forcar) forcar=1 ;;
    *) parar 'uso: scripts/atualizar.sh [--forcar]' ;;
  esac

  source scripts/producao.sh
  source scripts/notificar.sh
  trap avisar_resultado EXIT

  # Em .git, que o container não alcança
  exec 9> .git/atualizar.trava
  if ! flock -n 9; then
    echo 'Há outra atualização em andamento. Esperando a vez.'
    flock 9
  fi

  [[ $(git rev-parse --abbrev-ref HEAD) == main ]] || parar 'a pasta não está na branch main.'
  exigir_pasta_limpa 'há alterações sem commit na pasta (acima).'

  git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
  local alvo publicado
  alvo=$(git rev-parse refs/remotes/origin/main)
  # Não basta olhar o HEAD: o push pode ter saído desta mesma pasta
  publicado=$(cat .git/commit-publicado 2> /dev/null || true)
  if [[ $publicado == "$alvo" && -z $forcar ]]; then
    echo "Já publicado: ${alvo:0:7}. Nada a fazer."
    ENVIAR_AVISO=
    return 0
  fi
  git merge-base --is-ancestor HEAD "$alvo" ||
    parar 'há commits nesta pasta que não estão na main do GitHub.'

  ALVO=$alvo
  VERSAO=$(git log -1 --format=%s "$alvo")
  echo "Atualizando para ${alvo:0:7} $VERSAO"
  echo 'Backup do banco:'
  scripts/backup.sh
  git merge --quiet --ff-only "$alvo"

  # Separado do up: se a compilação falhar, a versão no ar continua
  echo 'Compilando.'
  compose build || parar 'a compilação falhou. A versão anterior continua no ar.'
  exigir_pasta_limpa 'a pasta mudou durante a compilação (acima). A versão anterior continua no ar.'

  echo 'Subindo.'
  # Daqui em diante, o que está no ar só volta a ser conhecido se tudo der certo
  rm -f .git/commit-publicado
  if ! compose up -d || ! esperar_saude; then
    echo 'Para ver o motivo:' >&2
    echo "  cd $RAIZ && docker compose --env-file .env.producao -f docker-compose.producao.yml logs --tail 100 app migrar" >&2
    parar 'o app não ficou saudável e pode estar fora do ar.'
  fi

  echo "$alvo" > .git/commit-publicado
  echo "Publicado: ${alvo:0:7}."
}

atualizar "$@"; exit
