# Tarefas

Status: `[ ]` a fazer, `[~]` em andamento, `[x]` pronta.

## Fila de execução
1. 6.3 Preparar a publicação (em andamento)
2. 7 Importar CSV do Inter (em andamento)
3. 8 Parcelas futuras
4. 9 Vincular a fatura às contas fixas
5. 10.1 Avisos de vencimento
6. 10.2 Limite por categoria
7. 10.3 Gráficos
8. 11 Sobra prevista com o último salário informado
9. 12 Publicar (depende de escolher a hospedagem)
10. 12.1 Atualização automática (em andamento)

## Fase 1: Base
- [x] **1. Estrutura do projeto** (sessão principal): Git, `.gitignore`, npm workspaces, Express, Vue, TypeScript, Tailwind e Vitest.
  Pronto quando: o app abre no navegador e os testes rodam.
- [x] **2. Cálculos** (`calculos`): divisão, acerto e sobra.
  Pronto quando: o exemplo do `docs/PLANEJAMENTO.md` dá acerto de R$ 285,00 e sobra de R$ 1.535,00.
- [x] **3. Banco e login** (`banco`): MySQL, Prisma, migrações, login com JWT e criação dos dois usuários.
  Pronto quando: um teste mostra que um usuário não lê salário nem gasto pessoal do outro.
- [x] **4. Lançamentos** (`frontend`): lista, filtros, criar, editar e excluir.
  Pronto quando: um gasto criado por um usuário, se dividido, aparece para o outro.
- [x] **5. Contas fixas** (`banco` e `frontend`): cadastro e repetição mensal.
  Pronto quando: o mês novo já traz as contas e o valor pode ser ajustado só nele.
- [x] **5.1 Visual do Stitch** (`frontend`): nome "Casa em Dia", fontes, ícones, cores por pessoa, menu e telas já prontas, seguindo `design/`.
  Pronto quando: entrar, lançamentos, novo gasto e contas fixas seguem as imagens de `design/`, sem mudar o que já funciona.
- [x] **6. Resumo e acerto** (`frontend`): telas, visão de cada pessoa e "marcar como pago".
  Pronto quando: o exemplo, lançado no app, mostra o mesmo resultado da tarefa 2.
- [x] **6.1 Previsão de meses futuros** (`banco` e `frontend`): contas fixas aparecem como "Previsto", sem gravar.
  Pronto quando: um mês futuro mostra as contas fixas e a previsão do acerto e da sobra, sem permitir editar ou pagar.
- [x] **6.2 Segurança e troca de senha** (`banco` e `frontend`): sessões no servidor, trocar senha e limite de login.
  Pronto quando: a senha é trocada pela tela e "Sair" invalida o acesso.
- [ ] **6.3 Preparar a publicação** (`banco`): API servindo as telas, Docker de produção e backup.
  Pronto quando: o app sobe em modo de produção na própria máquina e o backup é restaurado em um banco de teste.

## Fase 2: Cartão
- [ ] **6.5 Exclusão em lote de lançamentos** (`banco` e `frontend`): selecionar e excluir vários de uma vez. Commitada, falta o teste no navegador.

- [ ] **7. Importar CSV do Inter.** Depende de um CSV real para validar as colunas.
- [ ] **8. Parcelas futuras**, sem duplicar em nova importação.
- [ ] **9. Vincular itens da fatura às contas fixas.**
  Fase pronta quando: a fatura de exemplo soma R$ 1.000,00, com R$ 200,00 da outra pessoa.

## Fase 3: Acompanhamento
Detalhes em `docs/TAREFA_10.md`.
- [ ] **10.1 Avisos de vencimento**, com "Marcar como paga".
- [ ] **10.2 Limite por categoria**, sobre a minha parte.
- [ ] **10.3 Gráficos**, na tela Acompanhamento.

## Ajustes e publicação
- [ ] **11. Sobra prevista com o último salário informado**, com aviso na tela.
- [ ] **12. Publicar o app.** Ver `docs/PUBLICACAO.md`.
- [~] **12.1 Atualização automática** (`banco`): um push na `main` do GitHub avisa a API, e o servidor faz backup, compila e sobe a versão nova.
  Pronto quando: um push na `main` aparece publicado sem ninguém entrar no servidor.
- [~] **13. Layout responsivo** (`frontend`): uso no telefone. Falta o teste no aparelho.
- [x] **13.1 Versão do app** e aviso no Discord com o que mudou: `npm run publicar`.

## Estrutura da API
Padrão em `docs/ESTRUTURA.md`.
- [x] **14.0 Testes de contrato.**
- [x] **14.1 Base.**
- [x] **14.2 Percentual (modelo)**, com aprovação do padrão.
- [x] **14.3 Leitura.**
- [x] **14.4 Privados.**
- [x] **14.5 Contas fixas.**
- [x] **14.6 Autenticação.**
- [x] **14.7 Webhook do GitHub.**
- [x] **14.8 Resumo e acerto.**
- [x] **14.9 Lançamentos.**
- [x] **14.10 Importação da fatura.**
- [x] **14.11 Acabamento.**
