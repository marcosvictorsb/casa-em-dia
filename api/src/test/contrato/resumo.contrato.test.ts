// Resumo do mês e pagamentos do acerto.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  bancoCom,
  entrarTodos,
  erro,
  limparDados,
  novoApp,
  pedir,
  PESSOAS,
  prepararBancoDeTeste,
  recriarCasa,
  respostaJson,
  retrato,
  semCorpo,
  type App,
  type Banco,
  type Metodo,
  type Quem,
} from '../apoio/contrato'

let banco: Banco
let app: App
let cookies: Record<Quem, string>

beforeAll(async () => {
  banco = prepararBancoDeTeste()
  await recriarCasa(banco)
  app = novoApp(banco)
  cookies = await entrarTodos(app)
}, 60_000)

beforeEach(() => limparDados(banco))

afterAll(async () => {
  await banco?.$disconnect()
})

const chamar = async (quem: Quem, metodo: Metodo, caminho: string, corpo?: object, em = app) =>
  retrato(await pedir(em, metodo, caminho, cookies[quem], corpo))

const NAO_ACHOU = erro(404, 'Pagamento não encontrado')

/** Um gasto de R$ 10,00 do dono, dividido 70/30: a outra pessoa deve 300. */
async function gastar(mes = '2026-12') {
  const resposta = await chamar('dono', 'post', '/api/lancamentos', {
    data: `${mes}-10`,
    descricao: 'Mercado',
    categoria: 'Supermercado',
    formaPagamento: 'pix',
    valor: 1000,
    pagoPor: 'dono',
    divisao: { tipo: 'proporcional' },
  })
  return (resposta.corpo as { id: number }).id
}

const itemGasto = (id: unknown, mes = '2026-12') => ({
  id,
  data: `${mes}-10`,
  descricao: 'Mercado',
  categoria: 'Supermercado',
  contaFixa: false,
  valor: 1000,
  pagoPor: 'dono',
  divisao: { tipo: 'proporcional' },
  previsto: false,
})

const acerto = (id: unknown, mes = '2026-12') => ({
  de: 'outra',
  para: 'dono',
  valor: 300,
  parteOutraNoQueDonoPagou: 300,
  parteDonoNoQueOutraPagou: 0,
  itens: [{ ...itemGasto(id, mes), parteDono: 700, parteOutra: 300 }],
})

const pagar = (quem: Quem, mudancas: object = {}, em = app) =>
  chamar(
    quem,
    'post',
    '/api/acerto/pagamentos',
    { mes: '2026-12', valor: 100, faltaVista: 300, ...mudancas },
    em,
  )

describe('GET /api/resumo', () => {
  it.each(PESSOAS)('mês vazio: %s', async (quem) => {
    expect(await chamar(quem, 'get', '/api/resumo?mes=2026-12')).toStrictEqual(
      respostaJson(200, {
        mes: '2026-12',
        eu: quem,
        percentualDono: 7000,
        minhaParte: 0,
        salario: null,
        salarioDeMes: null,
        reservas: [],
        totalReservas: 0,
        sobra: null,
        previsao: false,
        acerto: {
          de: null,
          para: null,
          valor: 0,
          parteOutraNoQueDonoPagou: 0,
          parteDonoNoQueOutraPagou: 0,
          itens: [],
        },
        pagamentos: [],
        saldo: { de: null, para: null, falta: 0, quitado: true },
        podeMarcarComoPago: false,
      }),
    )
  })

  it.each(PESSOAS)('com gasto, salário e reserva: %s vê só o que é seu', async (quem) => {
    const id = await gastar()
    await chamar(quem, 'put', '/api/rendas/2026-12', { valorCentavos: 5000 })
    const reserva = await chamar(quem, 'post', '/api/reservas', {
      mes: '2026-12',
      descricao: 'Viagem',
      valorCentavos: 200,
    })
    const minhaParte = quem === 'dono' ? 700 : 300
    const resumo = (comPrivados: boolean, de: Quem) => {
      const parte = de === 'dono' ? 700 : 300
      return respostaJson(200, {
        mes: '2026-12',
        eu: de,
        percentualDono: 7000,
        minhaParte: parte,
        salario: comPrivados ? 5000 : null,
        salarioDeMes: null,
        reservas: comPrivados ? [reserva.corpo] : [],
        totalReservas: comPrivados ? 200 : 0,
        sobra: comPrivados ? 5000 - minhaParte - 200 : null,
        previsao: false,
        acerto: acerto(id),
        pagamentos: [],
        saldo: { de: 'outra', para: 'dono', falta: 300, quitado: false },
        podeMarcarComoPago: de === 'dono',
      })
    }
    expect(await chamar(quem, 'get', '/api/resumo?mes=2026-12')).toStrictEqual(resumo(true, quem))
    const ela = quem === 'dono' ? 'outra' : 'dono'
    expect(await chamar(ela, 'get', '/api/resumo?mes=2026-12')).toStrictEqual(resumo(false, ela))
  })

  it.each(PESSOAS)('mês futuro é previsão e não pode ser pago: %s', async (quem) => {
    await chamar('dono', 'put', '/api/percentual/2026-12', { percentualDono: 6000 })
    const conta = await chamar('dono', 'post', '/api/contas-fixas', {
      descricao: 'Aluguel',
      categoria: 'Moradia',
      formaPagamento: 'pix',
      valor: 1000,
      pagoPor: 'dono',
      divisao: { tipo: 'proporcional' },
      diaVencimento: 10,
      mesInicio: '2027-01',
    })
    const { id } = conta.corpo as { id: number }
    expect(await chamar(quem, 'get', '/api/resumo?mes=2027-01')).toStrictEqual(
      respostaJson(200, {
        mes: '2027-01',
        eu: quem,
        percentualDono: 6000,
        minhaParte: quem === 'dono' ? 600 : 400,
        salario: null,
        salarioDeMes: null,
        reservas: [],
        totalReservas: 0,
        sobra: null,
        previsao: true,
        acerto: {
          de: 'outra',
          para: 'dono',
          valor: 400,
          parteOutraNoQueDonoPagou: 400,
          parteDonoNoQueOutraPagou: 0,
          itens: [
            {
              ...itemGasto(`previsto-${id}`, '2027-01'),
              descricao: 'Aluguel',
              categoria: 'Moradia',
              contaFixa: true,
              previsto: true,
              parteDono: 600,
              parteOutra: 400,
            },
          ],
        },
        pagamentos: [],
        saldo: { de: 'outra', para: 'dono', falta: 400, quitado: false },
        podeMarcarComoPago: false,
      }),
    )
    expect(await banco.lancamento.count()).toBe(0)
  })

  it('mês inválido', async () => {
    for (const consulta of ['', '?mes=2026-13']) {
      expect(await chamar('dono', 'get', `/api/resumo${consulta}`)).toStrictEqual(
        erro(400, 'Informe o mês no formato AAAA-MM'),
      )
    }
  })
})

describe('POST /api/acerto/pagamentos', () => {
  it.each([
    ['dono', 'outra'],
    ['outra', 'dono'],
  ] as const)('%s recebe, registra e desfaz; %s só acompanha', async (recebe, passa) => {
    await chamar('dono', 'put', '/api/percentual/2026-12', { percentualDono: 6000 })
    // Cada um paga um gasto: quem recebe pagou o maior
    const lancar = async (pagoPor: Quem, valor: number) => {
      const resposta = await chamar(pagoPor, 'post', '/api/lancamentos', {
        data: '2026-12-10',
        descricao: 'Mercado',
        categoria: 'Supermercado',
        formaPagamento: 'pix',
        valor,
        pagoPor,
        divisao: { tipo: 'proporcional' },
      })
      return (resposta.corpo as { id: number }).id
    }
    const valores = { dono: 0, outra: 0, [recebe]: 5000, [passa]: 1000 }
    const doDono = await lancar('dono', valores.dono)
    const daOutra = await lancar('outra', valores.outra)
    const parteOutraNoQueDonoPagou = valores.dono * 0.4
    const parteDonoNoQueOutraPagou = valores.outra * 0.6
    const devido = Math.abs(parteOutraNoQueDonoPagou - parteDonoNoQueOutraPagou)
    expect(devido).toBe(recebe === 'dono' ? 1400 : 2600)

    const item = (id: number, pagoPor: Quem) => ({
      ...itemGasto(id),
      valor: valores[pagoPor],
      pagoPor,
      parteDono: valores[pagoPor] * 0.6,
      parteOutra: valores[pagoPor] * 0.4,
    })
    const resumo = (quem: Quem, pagamentos: { valor: number }[]) => {
      const falta = pagamentos.reduce((resto, pagamento) => resto - pagamento.valor, devido)
      return respostaJson(200, {
        mes: '2026-12',
        eu: quem,
        percentualDono: 6000,
        minhaParte: quem === 'dono' ? 3600 : 2400,
        salario: null,
        salarioDeMes: null,
        reservas: [],
        totalReservas: 0,
        sobra: null,
        previsao: false,
        acerto: {
          de: passa,
          para: recebe,
          valor: devido,
          parteOutraNoQueDonoPagou,
          parteDonoNoQueOutraPagou,
          itens: [item(doDono, 'dono'), item(daOutra, 'outra')],
        },
        pagamentos,
        saldo: { de: passa, para: recebe, falta, quitado: false },
        podeMarcarComoPago: quem === recebe,
      })
    }

    expect(await pagar(passa, { faltaVista: devido })).toStrictEqual(
      erro(403, 'Somente quem recebe pode marcar como pago'),
    )
    const primeiro = await pagar(recebe, { faltaVista: devido })
    expect(primeiro).toStrictEqual(respostaJson(201, { id: expect.any(Number) }))
    const { id } = primeiro.corpo as { id: number }
    const segundo = await pagar(recebe, {
      valor: 50,
      faltaVista: devido - 100,
      data: '2026-12-01',
    })
    const pagamentos = (quem: Quem) => [
      {
        id: (segundo.corpo as { id: number }).id,
        de: passa,
        valor: 50,
        data: '2026-12-01',
        podeDesfazer: quem === recebe,
      },
      { id, de: passa, valor: 100, data: '2026-12-29', podeDesfazer: quem === recebe },
    ]
    for (const quem of PESSOAS) {
      expect(await chamar(quem, 'get', '/api/resumo?mes=2026-12')).toStrictEqual(
        resumo(quem, pagamentos(quem)),
      )
    }

    expect(await chamar(passa, 'delete', `/api/acerto/pagamentos/${id}`)).toStrictEqual(
      erro(403, 'Somente quem registrou pode desfazer o pagamento'),
    )
    expect(await chamar(recebe, 'delete', `/api/acerto/pagamentos/${id}`)).toStrictEqual(
      semCorpo(),
    )
    expect(await chamar(recebe, 'delete', `/api/acerto/pagamentos/${id}`)).toStrictEqual(NAO_ACHOU)
    for (const quem of PESSOAS) {
      expect(await chamar(quem, 'get', '/api/resumo?mes=2026-12')).toStrictEqual(
        resumo(quem, pagamentos(quem).slice(0, 1)),
      )
    }
  })

  it('erros', async () => {
    const nada = erro(409, 'Não há nada a pagar neste mês')
    expect(await pagar('dono')).toStrictEqual(nada)
    await gastar()
    expect(await pagar('outra')).toStrictEqual(
      erro(403, 'Somente quem recebe pode marcar como pago'),
    )
    expect(await pagar('dono', { faltaVista: 299 })).toStrictEqual(
      erro(409, 'O acerto mudou. Confira o valor e tente de novo'),
    )
    expect(await pagar('dono', { valor: 301 })).toStrictEqual(
      erro(400, 'O valor é maior do que o que falta', ['valor']),
    )
    expect(await pagar('dono', { data: '2026-12-30' })).toStrictEqual(
      erro(400, 'A data não pode ser futura', ['data']),
    )
    expect(await pagar('dono', { mes: '2027-01' })).toStrictEqual(
      erro(409, 'Este mês ainda é uma previsão. Marque o pagamento quando o mês chegar', ['mes']),
    )
    for (const quem of PESSOAS) {
      expect(await chamar(quem, 'post', '/api/acerto/pagamentos', {})).toStrictEqual(
        erro(400, 'Confira os dados do pagamento', ['mes', 'valor', 'faltaVista']),
      )
    }
    expect(await pagar('dono', { valor: 0, data: '1999-01-01' })).toStrictEqual(
      erro(400, 'Confira os dados do pagamento', ['valor', 'data']),
    )
    expect(await banco.pagamentoAcerto.count()).toBe(0)
    expect((await pagar('dono', { valor: 300 })).status).toBe(201)
    expect(await pagar('dono')).toStrictEqual(nada)
  })

  it('DELETE: id inválido ou que não existe', async () => {
    for (const quem of PESSOAS) {
      for (const id of ['abc', 0, -1, 2147483648, 999999999]) {
        expect(await chamar(quem, 'delete', `/api/acerto/pagamentos/${id}`)).toStrictEqual(
          NAO_ACHOU,
        )
      }
    }
  })

  it('DELETE: apagado por outro pedido no meio responde 404', async () => {
    await gastar()
    const { id } = (await pagar('dono')).corpo as { id: number }
    const emDisputa = novoApp(
      bancoCom(banco, 'pagamentoAcerto', () =>
        banco.pagamentoAcerto.delete({ where: { id } }),
      ),
    )
    expect(
      await chamar('dono', 'delete', `/api/acerto/pagamentos/${id}`, undefined, emDisputa),
    ).toStrictEqual(NAO_ACHOU)
  })
})
