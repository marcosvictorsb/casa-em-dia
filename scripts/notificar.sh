# Aviso no Discord. Carregado pelo atualizar.sh; não é para rodar sozinho.
# O endereço é secreto: fica em DISCORD_WEBHOOK_URL no .env.producao, e vazio
# desliga o aviso.

# Valor de uma variável do .env.producao, sem aspas
do_env() {
  sed -n "s/^$1=//p" "$ARQUIVO_ENV" | tail -n 1 | tr -d "\"' \r"
}

# Texto seguro para dentro de uma string JSON
em_json() {
  local t
  t=$(printf '%s' "$1" | tr '\n' '\001' | tr -d '\000\002-\037')
  t=${t//\\/\\\\}
  t=${t//\"/\\\"}
  printf '%s' "${t//$'\001'/\\n}"
}

# notificar TITULO COR DESCRICAO
# Nunca falha: um problema no Discord não pode interromper a publicação
notificar() {
  local url
  url=$(do_env DISCORD_WEBHOOK_URL) || return 0
  [[ -n $url ]] || return 0

  # O endereço vai pela entrada padrão, para não aparecer na lista de processos.
  # Sem menções: o texto pode trazer a mensagem de um commit.
  printf 'url = "%s"\n' "$url" |
    curl --silent --fail --max-time 10 --output /dev/null --config - \
      --header 'Content-Type: application/json' \
      --data "{\"username\":\"Casa em Dia\",\"allowed_mentions\":{\"parse\":[]},\"embeds\":[{\"title\":\"$(em_json "$1")\",\"color\":$2,\"description\":\"$(em_json "${3:0:3000}")\",\"timestamp\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}]}" ||
    echo 'Aviso no Discord não enviado.' >&2
  return 0
}

# Lista do que entrou entre dois commits, separada por assunto
# o_que_mudou ANTES DEPOIS
o_que_mudou() {
  local assunto tipo novidades=() ajustes=()
  while IFS= read -r assunto; do
    tipo=
    if [[ $assunto =~ ^([a-z]+)(\([^\)]*\))?!?:\ *(.*)$ ]]; then
      tipo=${BASH_REMATCH[1]}
      assunto=${BASH_REMATCH[3]}
    fi
    case $tipo in
      feat) novidades+=("$assunto") ;;
      chore | docs | test) ;; # não muda nada para quem usa
      *) ajustes+=("$assunto") ;;
    esac
  done < <(git log --no-merges --reverse --format=%s "$1..$2" 2> /dev/null)
  secao '✨ Novidades' "${novidades[@]}"
  secao '🔧 Ajustes' "${ajustes[@]}"
}

# secao TITULO ITENS... (até 8, para caber no cartão)
secao() {
  local titulo=$1 item
  shift
  (($#)) || return 0
  printf '**%s**\n' "$titulo"
  for item in "${@:1:8}"; do printf '• %s\n' "$item"; done
  (($# <= 8)) || printf '… e mais %s\n' "$(($# - 8))"
  printf '\n'
}

link_do_repo() {
  local repo
  repo=$(git remote get-url origin 2> /dev/null) || return 0
  [[ $repo =~ github\.com[:/]([^/]+/[^/]+)$ ]] || return 0
  printf 'https://github.com/%s' "${BASH_REMATCH[1]%.git}"
}

# link_das_mudancas ANTES DEPOIS
link_das_mudancas() {
  local repo
  repo=$(link_do_repo)
  [[ -n $repo ]] || return 0
  if [[ -n $1 && $1 != "$2" ]]; then
    printf '%s/compare/%s...%s' "$repo" "$1" "$2"
  else
    printf '%s/commit/%s' "$repo" "$2"
  fi
}
