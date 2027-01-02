# Estrutura da API

Organização em camadas, no modelo do `track-okr-api`. Exemplos no código:
`api/src/domains/percentual/` (o menor completo) e `domains/lancamentos/`.

## Pastas

```text
api/src/
  app.ts  servidor.ts  criar-usuarios.ts
  configs/           ambiente (.env), cabeçalhos e telas, erro 500
  middlewares/       login, origem (CSRF), limite de tentativas, assinatura
  protocols/         presenter, tipos HTTP, transação e dependências
  adapters/services/ senha (Argon2) e token (JWT)
  infra/database/    conexão, transação, trava da casa, deadlock, visibilidade
  shared/            mês, pessoa, usuário, id da URL, opções, gasto, validação
  domains/           autenticacao, percentual, leitura, privados, contas-fixas,
                     lancamentos, importacao, resumo, acompanhamento,
                     webhook-github
  gerado/            cliente do Prisma (não versionado)
  test/
    apoio/           banco de teste, usuários de teste e ajudantes
    contrato/        status e corpo de cada endereço, por HTTP
    integracao/      API por HTTP, transação e repositories, com banco de teste
    unit/            interactors e apoio, sem banco
```

`api/prisma/` tem o esquema e as migrações.

## Fluxo de um pedido

```text
router -> middleware -> controller -> interactor -> repository -> banco
                                          |
                                      presenter -> resposta
```

Cada pasta de `domains/` tem só o que usa:

| Pasta | Faz | Não faz |
|---|---|---|
| `routers/` | endereço, método e middlewares | regra ou consulta |
| `controllers/` | repassa o usuário do token e os dados crus, e envia a resposta | validar ou decidir o resultado |
| `usecases/` | interactors: permissão, validação, regra e transação | conhecer Express ou Prisma |
| `repository/` | consultas Prisma | decidir o status HTTP |
| `entity/` | tipos, constantes e regras do assunto | acessar o banco |
| `schemas/` | validação com Zod | |
| `interfaces/` | contratos entre as camadas | |
| `factories/` | monta as peças | regra |

Duas exceções, só de tipo (somem na compilação):

- `entity/` e `shared/` importam os tipos de enum de `gerado/` (`Papel`,
  `TipoDivisao`, `FormaPagamento`), para não repetir a lista do esquema.
- `resumo/factories/repositorios.do.acerto.ts` usa o tipo da transação.

## Nomes

| O quê | Arquivo | Nome no código |
|---|---|---|
| Router | `routers/index.ts` | `rotasDeLancamentos(deps)` |
| Controller | `criar.lancamento.controller.ts` | `CriarLancamentoController.criar()` |
| Interactor | `criar.lancamento.interactor.ts` | `CriarLancamentoInteractor.execute()` |
| Repository | `lancamento.repository.ts` | `LancamentoRepository` |
| Entity | `lancamento.entity.ts` | `LancamentoEntity` |
| Schema | `schemas/lancamento.ts` | `lancamentoSchema` |
| Interface do caso | `criar.lancamento.interface.ts` | `InputCriarLancamento`, `CriarLancamentoInteractorDependencies` |
| Interface comum | `default.interfaces.ts` | `ILancamentoRepository` |
| Factory | `criar.lancamento.factory.ts` | `makeCriarLancamentoController(deps)` |

- Palavras separadas por ponto, sufixo em inglês e assunto em português. Pastas
  em minúsculas, com hífen.
- Cada pasta de camada tem um `index.ts`. Entre áreas, use os apelidos
  (`@domains/...`, `@shared/...`), definidos em `api/tsconfig.json` e
  `vitest.config.ts`.
- Um caso de uso = controller, interactor, factory e interface. Repository e
  entity são um por assunto. Não há camada de gateway.

## Contratos

- **Entrada:** corpo, parâmetros e consulta chegam ao interactor como `unknown`.
  Ele confere a permissão e depois valida, na ordem em que os erros devem
  aparecer (campos recusados: `camposComErro`).
- **Respostas:** pelo `Presenter`, com erros no formato `{ erro, campos }`.
- **Repository:** recebe `Prisma.TransactionClient`, que serve para a conexão e
  para a transação. O que repete em deadlock fora de transação fica em uma classe
  que exige `Banco` (`PercentualRepositoryForaDeTransacao`).
- **Transação:** o interactor recebe `ITransacaoDaCasa` (trava a casa) ou
  `ITransacao`, de `protocols/transacao.ts`. A factory monta com
  `criarTransacaoDaCasa`, `criarTransacao` ou `criarTransacaoPadrao`.
- **Dependências:** factories recebem `Dependencias` (banco e relógio); routers,
  `DependenciasDasRotas` (mais o `login`).
- **Erros inesperados:** o interactor deixa subir. `configs/erros.ts` responde
  500 e registra só o código ou o nome. Nunca registre mensagem de erro, corpo
  de pedido ou valores.

## Como criar um caso de uso

Exemplo: `arquivar.lancamento`. Copie os arquivos de
`excluir.lancamento`, que é o caso mais curto.

1. Se mudar o banco, crie uma **migração nova** em `api/prisma/`.
2. `schemas/`: o formato do corpo, se houver.
3. `interfaces/arquivar.lancamento.interface.ts`: `Input...` (com
   `usuario: UsuarioLogado` e os dados como `unknown`) e as dependências do
   interactor e do controller (`Pick<XInteractor, 'execute'>`). Método novo do
   repository entra em `default.interfaces.ts`.
4. `repository/`: a consulta, com o usuário como primeiro parâmetro. **Todo
   filtro usa o usuário do token**, nunca um id enviado pela tela.
5. `usecases/arquivar.lancamento.interactor.ts`: permissão, validação, regra e
   resposta pelo `presenter`. Cálculo de divisão, acerto ou sobra vem de
   `dominio/`.
6. `controllers/`: passa `res.locals.usuario` e os dados do pedido, e responde.
7. `factories/`: `makeArquivarLancamentoController(deps)`.
8. Exporte nos `index.ts` e registre o endereço em `routers/index.ts`, com
   `login`. Domínio novo: registre o router em `app.ts`.
9. Testes:
   - `test/unit/<domínio>/usecases/`, com repository falso de `mocks/`;
   - `test/integracao/`, o repository com os dois usuários;
   - `test/contrato/`, status e corpo de cada resposta, com os dois usuários.
10. `npm test`, `npm run lint`, `npm run typecheck` e `npm run build`.

## Regras que não podem quebrar

As do `CLAUDE.md`, em especial:

- toda consulta filtra pelo usuário do token;
- cada rota testada com os dois usuários;
- dinheiro em centavos inteiros;
- os testes de `test/contrato/` fixam o comportamento: só mudam quando o
  comportamento muda de propósito.

## Exceções registradas

- `middlewares/validar-troca-de-senha.ts` valida antes do interactor, de
  propósito: um corpo inválido não gasta tentativa no limite.
- Nomes de middlewares e utilitários com mais de uma palavra usam hífen
  (`limite-de-tentativas.ts`, `casa-travada.ts`). O ponto separa as partes dos
  arquivos de caso de uso.
- `criar-usuarios.ts` mostra a mensagem de erro no terminal, para dizer o que
  falta preencher. Não é log do servidor.
