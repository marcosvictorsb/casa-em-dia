# Controle financeiro a dois

App web para duas pessoas dividirem as contas e controlarem o cartão.
O que construir: `docs/PLANEJAMENTO.md`. Ordem e status: `TAREFAS.md`.

## Tecnologia
TypeScript em tudo. Telas: Vue 3, Vite, Tailwind CSS, Vue Router e Pinia. API: Express. Banco: MySQL 8 com Prisma. Login: JWT próprio. Zod, Papa Parse, Vitest. Node 22 (`.nvmrc`), npm workspaces.

## Estrutura
- `dominio/`: regras de cálculo, em funções puras, sem banco nem Vue
- `api/`: servidor Express em camadas (router, controller, interactor, repository), uma pasta por área em `api/src/domains/`. Padrão e guia de caso de uso em `docs/ESTRUTURA.md`
- `web/`: telas e componentes Vue
- `api/prisma/`: esquema do banco e migrações

## Regras que não podem quebrar
- Dinheiro em centavos inteiros. Nunca usar ponto flutuante para valores.
- Divisão padrão proporcional, guardada por mês. Mudar o percentual não altera meses anteriores.
- Na divisão, a parte da outra pessoa é arredondada ao centavo e o dono da casa fica com o restante.
- Salário, sobra e gastos pessoais são privados. O MySQL não faz essa proteção: **a API é responsável**. Toda consulta filtra pelo usuário do token, nunca por um id enviado pela tela, e cada rota tem teste com os dois usuários.
- Senhas guardadas apenas como hash (Argon2). JWT em cookie `httpOnly`, com expiração. Segredos somente no `.env`.
- Item importado da fatura começa como "só meu".
- Conta fixa paga no cartão é vinculada ao item da fatura, sem contar duas vezes.

## Padrões
- Textos da interface em português do Brasil, valores no formato R$ 1.234,56.
- App web responsivo: telefone e computador.
- Toda regra de cálculo tem teste.
- Nunca versionar CSV de fatura, `.env` ou dados reais. Testes usam dados fictícios ou anonimizados.

## Fluxo de cada tarefa
1. Mostrar o plano e esperar aprovação.
2. Delegar ao agente da área (`banco`, `calculos` ou `frontend`).
3. Passar pelo agente `revisor` e corrigir o que for apontado.
4. Esperar o usuário testar.
5. Atualizar `TAREFAS.md` e fazer commit somente com o ok do usuário.
