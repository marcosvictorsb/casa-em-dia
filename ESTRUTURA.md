# Nova estrutura da API (tarefa 14)

Padrão para reorganizar a `api/` no modelo do `track-okr-api`. O exemplo no
código é `api/src/domains/percentual/`.

## Objetivo

Separar o que hoje está misturado nos arquivos de rota (validação, regra, acesso
ao banco e resposta HTTP) em camadas com uma responsabilidade cada.

**É só reorganização.** Os endereços, os dados aceitos, as respostas, o banco e
as telas continuam iguais. Quem usa o app não percebe diferença.

## Como está hoje

- `api/src/rotas/`: 10 arquivos; os maiores são `importacao.ts` (240 linhas),
  `lancamentos.ts` (225) e `contas-fixas.ts` (196).
- `api/src/`: arquivos soltos de apoio (`geracao.ts`, `sessao.ts`,
  `visibilidade.ts`, `percentual.ts`, etc.).
- Testes: quase todos chamam a API por HTTP, com banco de teste. Isso é a nossa
  rede de segurança para mudar por dentro.

## Como vai ficar

```text
api/src/
  app.ts  servidor.ts  criar-usuarios.ts
  configs/          ambiente, rotas, segurança, tratamento de erros
  middlewares/      login, origem, validação do corpo
  protocols/        presenter, tipos HTTP, transação e dependências
  adapters/services/  senha (Argon2), token (JWT), log
  infra/database/   conexão do Prisma, trava da casa, repetição em deadlock
  shared/           mês, pessoa, usuário, opções, gasto, validação
  domains/
    autenticacao/
    percentual/
    leitura/
    privados/        salário e reservas
    contas-fixas/
    lancamentos/
    importacao/
    resumo/          resumo e acerto
    webhook-github/
  test/             apoio dos testes
```

Cada pasta de `domains/` tem só o que usa:

```text
routers/       endereços e middlewares
controllers/   lê o pedido, chama o interactor, devolve a resposta
usecases/      interactors: a regra do caso de uso
repository/    consultas com Prisma
entity/        tipos, constantes e regras do assunto
schemas/       validação com Zod
interfaces/    contratos entre as camadas
factories/     monta as peças
```

Fluxo de um pedido:

```text
router -> middleware -> controller -> interactor -> repository -> banco
                                          |
                                      presenter -> resposta
```

`dominio/` (cálculos puros) e `web/` não mudam. `api/prisma/` fica onde está,
para não mexer nas migrações nem na publicação.

## Nomenclatura

Segue o seu padrão: palavras separadas por ponto, sufixo em inglês dizendo a
camada, assunto em português.

| O quê | Arquivo | Nome no código |
|---|---|---|
| Router | `routers/index.ts` | `rotasDeLancamentos(deps)` |
| Controller | `criar.lancamento.controller.ts` | `CriarLancamentoController.criar()` |
| Interactor | `criar.lancamento.interactor.ts` | `CriarLancamentoInteractor.execute()` |
| Repository | `lancamento.repository.ts` | `LancamentoRepository` |
| Entity | `lancamento.entity.ts` | `LancamentoEntity` |
| Schema | `schemas/criar.lancamento.ts` | `criarLancamentoSchema` |
| Interface do caso | `criar.lancamento.interface.ts` | `InputCriarLancamento`, `CriarLancamentoInteractorDependencies` |
| Interface comum | `default.interfaces.ts` | `ILancamentoRepository`, `DaCasa` |
| Factory | `criar.lancamento.factory.ts` | `makeCriarLancamentoController(deps)` |

Outras regras:

- Pastas em minúsculas, com hífen quando houver duas palavras (`contas-fixas`).
- Classes em `PascalCase`; variáveis e métodos em `camelCase`.
- Cada pasta de camada tem um `index.ts` que exporta o conteúdo dela.
- Um caso de uso = um controller, um interactor, uma factory e uma interface.
  Repository e entity são um por assunto.
- Não há camada de gateway: o interactor recebe os repositories direto, pela
  interface.
- Importações entre áreas usam os apelidos (`@domains/...`, `@protocols/...`).

## Responsabilidade de cada camada

| Camada | Faz | Não faz |
|---|---|---|
| Router | endereço, método e middlewares | regra ou consulta |
| Controller | repassa o usuário do token e os dados crus do pedido, e envia a resposta | validar ou decidir o resultado |
| Interactor | permissão, validação da entrada, regra e transação; recebe repositories (por interface), relógio e, se usar, log; usa os cálculos de `dominio/` | conhecer Express ou Prisma |
| Repository | consultas Prisma; devolve entity ou valor simples | decidir o status HTTP |
| Presenter | formato das respostas | regra |

## Contratos

- **Entrada:** corpo, parâmetros e consulta chegam ao interactor como `unknown`.
  Ele confere a permissão e depois valida com o schema (campos recusados:
  `camposComErro`), na ordem em que os erros devem aparecer.
- **Repository:** recebe `Prisma.TransactionClient`, que serve para a conexão
  normal e para a transação. O que não pode rodar dentro de transação (repetir em
  deadlock) fica em uma classe que exige `Banco`, como
  `PercentualRepositoryForaDeTransacao`.
- **Transação:** o interactor recebe `ITransacaoDaCasa<{ ... }>`
  (`protocols/transacao.ts`) e chama `executar(casaId, bloco)`. A casa fica
  travada e o bloco recebe os repositories ligados à transação. Quem monta é a
  factory, com `criarTransacaoDaCasa`.
- **Transação sem travar a casa:** `ITransacao`, montada com `criarTransacao`.
  Mesmo isolamento e repetição em deadlock; o bloco trava o que precisar.
- **Dependências:** factories recebem `Dependencias` (banco e relógio); routers,
  `DependenciasDasRotas` (mais o `login`). Ambos em `protocols/dependencias.ts`.
- **Controller:** o tipo é `{ interactor: Pick<XInteractor, 'execute'> }`.

## Arquivos de um domínio completo

Exemplo: `domains/lancamentos/`, com os cinco casos de uso de hoje (listar,
criar, atualizar, excluir e excluir em lote).

```text
domains/lancamentos/
  routers/index.ts
  controllers/
    listar.lancamentos.controller.ts
    criar.lancamento.controller.ts
    atualizar.lancamento.controller.ts
    excluir.lancamento.controller.ts
    excluir.lancamentos.lote.controller.ts
    index.ts
  usecases/          os mesmos cinco nomes, com .interactor.ts, e index.ts
  factories/         os mesmos cinco nomes, com .factory.ts, e index.ts
  interfaces/        os mesmos cinco nomes, com .interface.ts,
                     default.interfaces.ts e index.ts
  repository/lancamento.repository.ts
  entity/lancamento.entity.ts
  schemas/
    criar.lancamento.ts
    atualizar.lancamento.ts
    excluir.lancamentos.lote.ts
    index.ts
```

## Casos de uso de cada domínio

Cada um vira um conjunto de arquivos como o de cima.

| Domínio | Casos de uso |
|---|---|
| `autenticacao` | `entrar`, `sair`, `trocar.senha`, `buscar.usuario.logado` |
| `percentual` | `buscar.percentual`, `definir.percentual` |
| `leitura` | `listar.pessoas`, `listar.opcoes` |
| `privados` | `listar.rendas`, `salvar.renda`, `excluir.renda`, `listar.reservas`, `criar.reserva`, `atualizar.reserva`, `excluir.reserva` |
| `contas-fixas` | `listar.contas.fixas`, `criar.conta.fixa`, `atualizar.conta.fixa`, `ativar.conta.fixa`, `gerar.lancamentos.do.mes` |
| `lancamentos` | `listar.lancamentos`, `criar.lancamento`, `atualizar.lancamento`, `excluir.lancamento`, `excluir.lancamentos.lote` |
| `importacao` | `previsualizar.fatura`, `importar.fatura` |
| `resumo` | `buscar.resumo`, `registrar.pagamento`, `desfazer.pagamento` |
| `webhook-github` | `pedir.atualizacao` |

## Um caso completo: excluir lançamento

```ts
// routers/index.ts
rotas.delete('/lancamentos/:id', login, (req, res) => excluir.excluir(req, res))

// controllers/excluir.lancamento.controller.ts
export class ExcluirLancamentoController {
  constructor(private params: ExcluirLancamentoControllerDependencies) {}

  async excluir(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      id: req.params.id,
    })
    res.status(resposta.status).json(resposta.body)
  }
}

// interfaces/excluir.lancamento.interface.ts
export interface InputExcluirLancamento {
  usuario: UsuarioLogado
  id: unknown
}
export type ExcluirLancamentoInteractorDependencies = {
  lancamentos: ILancamentoRepository // a interface, não a classe do Prisma
  presenter: IPresenter
}
export type ExcluirLancamentoControllerDependencies = {
  interactor: Pick<ExcluirLancamentoInteractor, 'execute'>
}

// usecases/excluir.lancamento.interactor.ts
export class ExcluirLancamentoInteractor {
  constructor(private params: ExcluirLancamentoInteractorDependencies) {}

  async execute({ usuario, id }: InputExcluirLancamento): Promise<HttpResponse> {
    const { lancamentos, presenter } = this.params
    const lido = idSchema.safeParse(id)
    const lancamento = lido.success ? await lancamentos.buscarVisivel(usuario, lido.data) : null
    if (!lancamento) return presenter.notFound('Lançamento não encontrado')
    if (lancamento.pagoPorId !== usuario.id) {
      return presenter.forbidden('Somente quem pagou pode editar ou excluir')
    }
    const excluiu = await lancamentos.excluirDoPagador(usuario, lancamento.id)
    return excluiu ? presenter.noContent() : presenter.notFound('Lançamento não encontrado')
  }
}

// repository/lancamento.repository.ts
export class LancamentoRepository implements ILancamentoRepository {
  constructor(private banco: Prisma.TransactionClient) {}

  // O usuário é o primeiro parâmetro, obrigatório, em toda consulta
  async excluirDoPagador(usuario: UsuarioLogado, id: number) {
    const { count } = await this.banco.lancamento.deleteMany({
      where: { id, casaId: usuario.casaId, pagoPorId: usuario.id },
    })
    return count > 0
  }
}

// factories/excluir.lancamento.factory.ts
export function makeExcluirLancamentoController({ banco }: Dependencias) {
  const interactor = new ExcluirLancamentoInteractor({
    lancamentos: new LancamentoRepository(banco),
    presenter: new Presenter(),
  })
  return new ExcluirLancamentoController({ interactor })
}
```

O trecho é um modelo: o schema do id e os demais métodos entram na
implementação.

O `Presenter` devolve os erros no formato que as telas já esperam
(`{ erro, campos }`), e não `{ message }` como no `track-okr-api`.

## Testes

```text
api/src/test/
  apoio/             banco de teste, usuários de teste e ajudantes
  contrato/          status e corpo de cada endereço, por HTTP
  integracao/        transação e repositories, com o banco de teste
  unit/percentual/
    usecases/definir.percentual.interactor.test.ts
    mocks/percentual.repository.mock.ts
```

Cada interactor tem teste unitário com repository falso. Cada repository tem
teste de integração com duas casas ou dois usuários. Os testes antigos ainda
soltos em `api/src/` continuam valendo.

## Diferenças em relação ao track-okr-api

| Ponto | Lá | Aqui | Motivo |
|---|---|---|---|
| Banco | Sequelize e pasta `model` | Prisma, sem `model` | trocar de ORM mexe com os dados reais sem ganho de estrutura |
| Filtros do repository | entram só se o valor vier preenchido | usuário logado obrigatório | um filtro vazio não pode mostrar dados do outro |
| Factories | criam tudo ao importar | recebem banco e relógio | os testes injetam os deles |
| Gateway | entre o interactor e os repositories | não existe | na maioria dos casos só repassaria a chamada |
| Logs e erro 500 | registram os dados e o erro | sem valores, salários ou erro bruto | privacidade |

## Regras que não podem quebrar

As do `CLAUDE.md`, em especial:

- toda consulta filtra pelo usuário do token, nunca por um id vindo da tela;
- cada rota testada com os dois usuários;
- dinheiro em centavos inteiros;
- transações e travas continuam envolvendo as mesmas operações de hoje.

## Tarefas

Estão em `TAREFA_14.md`, uma a uma, com o que sai de onde e o critério de pronto.

## Cuidados

- **Publicação:** um push na `main` publica sozinho. Eu só envio quando você
  pedir.
- **Build de produção:** os apelidos de caminho precisam funcionar no `tsup` e
  no Docker. Por isso a imagem é conferida na 14.1 e no fim.
- **Trabalho em paralelo:** evitar mudanças de funcionalidade na `api/` enquanto
  a reorganização estiver aberta, para não haver conflito.
- **Volume:** haverá mais arquivos, e uma mudança simples passa por várias
  camadas. É o preço do padrão.

## Decisões em aberto

1. **ORM:** manter o Prisma (recomendo) ou trocar para Sequelize.
2. **Nomes:** sufixo em inglês com assunto em português (recomendo) ou tudo em
   inglês.
3. **Ritmo:** parar depois da 14.2 para você aprovar e depois fazer o resto
   direto (recomendo), ou parar a cada tarefa.
4. **Envio:** um push no final (recomendo) ou um a cada tarefa.
