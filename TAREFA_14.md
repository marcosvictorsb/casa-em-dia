# Tarefa 14: nova estrutura da API

O padrão (camadas, nomes, exemplo em código) está em `ESTRUTURA.md`. Aqui está
o que fazer, em ordem.

## Ponto de partida

- 568 testes antes da 14.0; 811 depois da 14.0 e da 14.1, que é a referência
  para as tarefas seguintes.
- Cobertura de linhas antes da 14.0: `api/` 96,4%, `dominio/` 100%, `web/` 92,0%.

## Como cada tarefa é executada

1. Agente `banco` implementa.
2. Testes, lint, tipos e build.
3. Agente `revisor`, e correção do que ele apontar.
4. Um commit. Sem push, até você pedir (o push publica no servidor).

## Ordem

```text
14.0 -> 14.1 -> 14.2 -> [sua aprovação] -> 14.3 a 14.8 -> 14.9 -> 14.10 -> 14.11
```

Uma por vez: todas mexem em `app.ts` e no apoio comum.

---

## 14.0 Testes de contrato

- Para cada endereço: status e corpo completo, no sucesso e em cada erro (sem
  login, sessão vencida, origem errada, dados inválidos, outro usuário, não
  encontrado).
- Cobrir os trechos sem teste em `contas-fixas.ts`, `importacao.ts`,
  `lancamentos.ts` e `login.ts`.
- Script `npm run cobertura` com `@vitest/coverage-v8`.

**Pronto quando:** tudo passa no código de hoje e a cobertura de `rotas/` não
tem trecho de regra sem teste. Os testes de contrato não mudam daqui em diante.

## 14.1 Base

| Hoje | Vai para |
|---|---|
| `banco.ts`, `casa-travada.ts`, `deadlock.ts`, `visibilidade.ts` | `infra/database/` |
| `config.ts`, `env.ts`, `web.ts` (cabeçalhos e telas) | `configs/` |
| `origem.ts` e o login exigido em `sessao.ts` | `middlewares/` |
| token e cookie de `sessao.ts` | `adapters/services/` |
| `mes.ts`, `opcoes.ts`, `pessoa.ts` | `shared/` |
| `lerCorpo`, `recusar` e `idEditavel` de `rotas/gasto.ts` | `middlewares/` e `protocols/` |
| campos e divisão do gasto de `rotas/gasto.ts` | `shared/gasto/` |
| `testes/` | `test/apoio/` |

- Criar `protocols/` (`Presenter`, `HttpResponse`), com erros no formato atual
  `{ erro, campos }`.
- Definir a **transação sem Prisma no interactor**: um serviço que executa o
  bloco com a casa travada e entrega os repositories já ligados à transação.
- Apelidos (`@domains`, `@configs`, `@infra`...) no `tsconfig`, no Vitest, no
  `tsx` e no `tsup`.
- `src/gerado/` e `prisma/` ficam onde estão.

**Pronto quando:** `npm run dev`, `criar-usuarios`, build e imagem Docker
funcionam.

## 14.2 Percentual (modelo)

- Sai de `percentual.ts` e `rotas/percentual.ts`.
- Casos: `buscar.percentual`, `definir.percentual`.
- `PercentualRepository`, com fixar e buscar o percentual do mês, que outras
  áreas usam.
- Testes unitários com repository falso.

**Pronto quando:** você ler o código e aprovar o padrão. Ajustes entram no
`ESTRUTURA.md` antes de seguir.

## 14.3 Leitura

- Sai de `rotas/leitura.ts`.
- Casos: `listar.pessoas`, `listar.opcoes`.

## 14.4 Privados

- Sai de `rotas/privados.ts`.
- Casos: listar, salvar e excluir renda; listar, criar, atualizar e excluir
  reserva.

**Atenção:** salário é o dado mais sensível. Nenhuma consulta sem o usuário do
token, e nada de valores em log.

## 14.5 Contas fixas

- Sai de `rotas/contas-fixas.ts` e `geracao.ts`.
- Casos: listar, criar, atualizar, ativar, `gerar.lancamentos.do.mes`.

**Atenção:** a geração não pode duplicar lançamento nem fixar percentual ao
apenas olhar um mês.

## 14.6 Autenticação

- Sai de `rotas/login.ts`, `sessao.ts` (sessões) e `usuarios.ts`.
- Casos: `entrar`, `sair`, `trocar.senha`, `buscar.usuario.logado`,
  `criar.casa.com.usuarios`.
- O limite de tentativas vira middleware.

**Atenção:** mensagens, tempos e limites de login continuam iguais.

## 14.7 Webhook do GitHub

- Sai de `rotas/webhook-github.ts`.
- Caso: `pedir.atualizacao`.

**Atenção:** a assinatura é conferida sobre os bytes recebidos, antes da
checagem de origem. Depois do envio, conferir uma entrega real com resposta 202.

## 14.8 Resumo e acerto

- Sai de `rotas/resumo.ts` e `acerto-do-mes.ts`.
- Casos: `buscar.resumo`, `registrar.pagamento`, `desfazer.pagamento`.

## 14.9 Lançamentos

- Sai de `rotas/lancamentos.ts` e `lancamentos-do-mes.ts`.
- Casos: listar, criar, atualizar, excluir, excluir em lote.

**Atenção:** privacidade entre os dois, previsão de meses futuros e exclusão em
lote "tudo ou nada".

## 14.10 Importação da fatura

- Sai de `rotas/importacao.ts`.
- Casos: `previsualizar.fatura`, `importar.fatura`.

**Atenção:** reimportar não duplica, e o limite maior de corpo vale só para
estas rotas.

## 14.11 Acabamento

- Apagar `rotas/` e o que sobrar solto em `src/`.
- Conferir build, imagem Docker e o app rodando.
- Atualizar `CLAUDE.md`, `.claude/agents` e `PLANEJAMENTO.md`.
- Guia curto: como criar um caso de uso novo.

**Pronto quando:** não resta nada fora do padrão e os testes de contrato passam
sem alteração.

---

## Vale para 14.2 a 14.10

1. Testes atuais e de contrato passam sem mudar cenários nem resultados.
2. Testes unitários de cada interactor, com repository falso.
3. Nenhum `prisma` fora de `repository/` e `infra/`.
4. Nenhum `express` dentro de `usecases/`.

## Suposições

Se você não disser o contrário: Prisma continua; nomes com sufixo em inglês e
assunto em português; paro só depois da 14.2; um push no final.
