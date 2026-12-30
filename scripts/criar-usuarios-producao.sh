#!/usr/bin/env bash
# Cria a casa e os dois usuários na produção. As senhas são digitadas aqui e não
# ficam gravadas em arquivo nem aparecem em linha de comando.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/producao.sh"

perguntar() { # variável, pergunta
  IFS= read -r -p "$2: " "$1"
  export "${1?}"
}
perguntar_senha() { # variável, pergunta
  local repetida
  IFS= read -r -s -p "$2 (10 caracteres ou mais): " "$1"
  echo
  IFS= read -r -s -p 'Repita a senha: ' repetida
  echo
  if [[ ${!1} != "$repetida" ]]; then
    echo 'As senhas não são iguais.' >&2
    exit 1
  fi
  export "${1?}"
}

perguntar CASA_NOME 'Nome da casa'
perguntar USUARIO_DONO_NOME 'Dono da casa: nome'
perguntar USUARIO_DONO_EMAIL 'Dono da casa: e-mail'
perguntar_senha USUARIO_DONO_SENHA 'Dono da casa: senha'
perguntar USUARIO_OUTRA_NOME 'Outra pessoa: nome'
perguntar USUARIO_OUTRA_EMAIL 'Outra pessoa: e-mail'
perguntar_senha USUARIO_OUTRA_SENHA 'Outra pessoa: senha'

variaveis=()
for nome in CASA_NOME USUARIO_{DONO,OUTRA}_{NOME,EMAIL,SENHA}; do
  variaveis+=(-e "$nome") # só o nome: o valor vem do ambiente
done
compose run --rm -T --build "${variaveis[@]}" criar-usuarios
