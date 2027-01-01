// Apoio dos testes de contrato. É o único arquivo deles que importa código da
// API: se algo mudar de lugar, só os imports daqui mudam.
import '@configs/env'
import request from 'supertest'
import { criarApp, type Dependencias } from '../../app'
import { criarPrisma, type Banco } from '@infra/database/banco'
import { esvaziar, prepararBancoDeTeste } from './banco-de-teste'
import { criarCasaComUsuarios } from '@domains/autenticacao/factories'

export { criarApp, criarPrisma, esvaziar, prepararBancoDeTeste }
export type { Banco, Dependencias }

export const ORIGEM = 'http://localhost:5173'
export const SEGREDO = 'segredo-so-de-teste-com-mais-de-32-caracteres'
/** 29/12/2026 em São Paulo: o mês atual dos testes é 2026-12. */
export const AGORA = new Date('2026-12-29T12:00:00Z')

// Dados fictícios
export const USUARIOS = {
  dono: { nome: 'Ana Teste', email: 'ana@example.com', senha: 'senha-ficticia-ana' },
  outra: { nome: 'Bia Teste', email: 'bia@example.com', senha: 'senha-ficticia-bia' },
}
export type Quem = keyof typeof USUARIOS
export type App = ReturnType<typeof criarApp>
export const PESSOAS: Quem[] = ['dono', 'outra']

export async function recriarCasa(banco: Banco) {
  await esvaziar(banco)
  await criarCasaComUsuarios(banco, {
    CASA_NOME: 'Casa de teste',
    USUARIO_DONO_NOME: USUARIOS.dono.nome,
    USUARIO_DONO_EMAIL: USUARIOS.dono.email,
    USUARIO_DONO_SENHA: USUARIOS.dono.senha,
    USUARIO_OUTRA_NOME: USUARIOS.outra.nome,
    USUARIO_OUTRA_EMAIL: USUARIOS.outra.email,
    USUARIO_OUTRA_SENHA: USUARIOS.outra.senha,
  })
}

/** Apaga o que os testes criam, sem tocar em usuários e sessões. */
export async function limparDados(banco: Banco) {
  await banco.pagamentoAcerto.deleteMany()
  await banco.lancamento.deleteMany()
  await banco.contaFixaMes.deleteMany()
  await banco.contaFixa.deleteMany()
  await banco.reserva.deleteMany()
  await banco.renda.deleteMany()
  await banco.percentual.deleteMany()
}

export const novoApp = (banco: Banco, extras: Partial<Dependencias> = {}) =>
  criarApp({
    banco,
    segredoJwt: SEGREDO,
    origens: [ORIGEM],
    producao: false,
    agora: () => AGORA,
    ...extras,
  })

export const entrar = (app: App, quem: Quem, senha = USUARIOS[quem].senha) =>
  request(app).post('/api/login').set('Origin', ORIGEM).send({ email: USUARIOS[quem].email, senha })

export const cookieDe = (resposta: request.Response) =>
  resposta.headers['set-cookie']![0]!.split(';')[0]!

export async function entrarTodos(app: App) {
  return {
    dono: cookieDe(await entrar(app, 'dono')),
    outra: cookieDe(await entrar(app, 'outra')),
  }
}

export type Metodo = 'get' | 'post' | 'put' | 'delete'

/** Pedido como a tela faz: com o cookie e, quando altera dados, com a origem. */
export function pedir(app: App, metodo: Metodo, caminho: string, cookie: string, corpo?: object) {
  const pedido = request(app)[metodo](caminho).set('Cookie', cookie)
  if (metodo !== 'get') pedido.set('Origin', ORIGEM)
  return corpo === undefined ? pedido : pedido.send(corpo)
}

const semValoresGerados = (cookie: string) =>
  cookie.replace(/^sessao=[^;]+/, 'sessao=<token>').replace(/Expires=(?!Thu, 01 Jan 1970)[^;]+/, 'Expires=<data>')

// Cabeçalhos de transporte, que não fazem parte do contrato
const DE_TRANSPORTE = ['date', 'connection', 'keep-alive', 'content-length', 'transfer-encoding']
const COM_VALOR_FIXADO = ['content-type', 'cache-control', 'set-cookie']

/**
 * O que o contrato fixa de uma resposta. `outros` é a lista completa dos demais
 * cabeçalhos presentes: um a mais ou a menos quebra o teste.
 */
export function retrato(resposta: request.Response) {
  const tipo: string | undefined = resposta.headers['content-type']
  const cookies = resposta.headers['set-cookie'] as unknown as string[] | undefined
  return {
    status: resposta.status,
    corpo: tipo?.startsWith('application/json') ? JSON.parse(resposta.text) : resposta.text,
    tipo,
    cache: resposta.headers['cache-control'] as string | undefined,
    cookie: cookies?.map(semValoresGerados),
    outros: Object.keys(resposta.headers)
      .filter((nome) => !DE_TRANSPORTE.includes(nome) && !COM_VALOR_FIXADO.includes(nome))
      .sort(),
  }
}

const JSON_UTF8 = 'application/json; charset=utf-8'

export const respostaJson = (status: number, corpo: unknown, cookie?: string[]) => ({
  status,
  corpo,
  tipo: JSON_UTF8,
  cache: 'no-store',
  cookie,
  outros: ['etag'],
})

export const semCorpo = (cookie?: string[], status = 204) => ({
  status,
  corpo: '',
  tipo: undefined,
  cache: 'no-store',
  cookie,
  outros: [] as string[],
})

/** A mesma resposta, com os cabeçalhos do limite de tentativas. */
export const comLimite = <R extends { outros: string[] }>(resposta: R, ...mais: string[]) => ({
  ...resposta,
  outros: [...resposta.outros, 'ratelimit', 'ratelimit-policy', ...mais].sort(),
})

export const erro = (status: number, mensagem: string, campos?: string[]) =>
  respostaJson(status, campos ? { erro: mensagem, campos } : { erro: mensagem })

export const COOKIE_NOVO = 'sessao=<token>; Max-Age=604800; Path=/api; Expires=<data>; HttpOnly; SameSite=Strict'
export const COOKIE_APAGADO = 'sessao=; Path=/api; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Strict'

const ESCRITAS = [
  'create',
  'createMany',
  'createManyAndReturn',
  'update',
  'updateMany',
  'updateManyAndReturn',
  'upsert',
  'delete',
  'deleteMany',
]

/**
 * Banco que roda `antes` uma vez, logo antes da primeira gravação no modelo, para
 * reproduzir pela API o que só acontece com dois pedidos ao mesmo tempo ou com
 * falha do banco. Vale para qualquer operação de escrita do Prisma.
 *
 * Estes testes ainda dependem de como o repository grava, e podem precisar de
 * ajuste (sem mudança de comportamento) se ele passar a usar SQL direto, gravar
 * em outro modelo, gravar por relação aninhada ou travar a linha na mesma
 * transação antes de escrever:
 * - autenticacao: "senha trocada durante a conferência" (sessao) e "senha trocada
 *   por outro pedido no meio" (usuario)
 * - lancamentos: "pagador trocado no meio do pedido", "mudança no meio do pedido
 *   não exclui nada" e "excluir em lote: falha do banco é 500" (lancamento)
 * - contas-fixas: "pagador trocado no meio do pedido" (contaFixa)
 * - resumo: "apagado por outro pedido no meio" (pagamentoAcerto)
 * - importacao: "falha ao gravar é 500" (lancamento)
 */
export function bancoCom(banco: Banco, modelo: string, antes: () => Promise<unknown>) {
  let feito = false
  // O modelo vem como texto, que o tipo da extensão não aceita
  const extensao = {
    query: {
      [modelo]: {
        async $allOperations({
          operation,
          args,
          query,
        }: {
          operation: string
          args: unknown
          query: (a: unknown) => Promise<unknown>
        }) {
          if (!feito && ESCRITAS.includes(operation)) {
            feito = true
            await antes()
          }
          return query(args)
        },
      },
    },
  }
  return banco.$extends(extensao as never) as unknown as Banco
}
