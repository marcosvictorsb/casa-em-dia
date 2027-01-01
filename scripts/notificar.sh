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

# Endereço da página do commit, se o repositório for do GitHub
link_do_commit() {
  local repo
  repo=$(git remote get-url origin 2> /dev/null) || return 0
  [[ $repo =~ github\.com[:/]([^/]+/[^/]+)$ ]] || return 0
  printf 'https://github.com/%s/commit/%s' "${BASH_REMATCH[1]%.git}" "$1"
}
