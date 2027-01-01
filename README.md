# Casa em Dia

App web para duas pessoas dividirem as contas da casa e controlarem o cartão:
lançamentos, contas fixas, acerto do mês e importação da fatura em CSV.
Funciona no computador e no telefone.

## Rodar no computador

Precisa de Node 22 (`.nvmrc`) e Docker.

```bash
nvm use
npm ci
cp .env.example .env      # preencha senhas, segredo e os dois usuários
docker compose up -d      # MySQL em 127.0.0.1:3311
npm run migrar
npm run criar-usuarios    # só na primeira vez
npm run dev
```

## Verificar

```bash
npm test          # usa o banco de teste
npm run lint
npm run typecheck
npm run build
npm run cobertura
```

## Pastas

| Pasta | Conteúdo |
|---|---|
| `api/` | servidor Express em camadas, com o esquema do banco em `api/prisma/` |
| `web/` | telas em Vue |
| `dominio/` | regras de cálculo |
| `scripts/` | publicação, backup e restauração |
| `design/` | telas de referência |
| `docs/` | documentação |

## Documentos

- [O que o app faz](docs/PLANEJAMENTO.md)
- [Padrão da API e como criar um caso de uso](docs/ESTRUTURA.md)
- [Publicação e backup](docs/PUBLICACAO.md)
- [Avisos, limites e gráficos (pendente)](docs/TAREFA_10.md)
- [Tarefas e andamento](TAREFAS.md)

Nunca versione o `.env`, faturas em CSV ou dados reais.
