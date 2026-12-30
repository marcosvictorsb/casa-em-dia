import { describe, expect, it } from 'vitest'
import { ErroDaFatura, lerFaturaInter, LIMITE_DE_ITENS, ehPagamentoDeFatura } from './fatura'

// Todos os dados são fictícios.
const CABECALHO = '"Data","Lançamento","Categoria","Tipo","Valor"'

interface Campos {
  data?: string
  descricao?: string
  categoria?: string
  tipo?: string
  valor?: string
}

const linha = ({
  data = '05/12/2026',
  descricao = 'LOJA FICTICIA',
  categoria = 'COMPRAS',
  tipo = 'Compra à vista',
  valor = 'R$ 35,57',
}: Campos = {}) => [data, descricao, categoria, tipo, valor].map((c) => `"${c}"`).join(',')

const arquivo = (...linhas: string[]) => '\uFEFF' + [CABECALHO, ...linhas].join('\r\n') + '\r\n'

const ler = (campos: Campos) => lerFaturaInter(arquivo(linha(campos)))[0]!

describe('leitura da fatura do Inter', () => {
  it('lê um item com BOM, aspas e CRLF', () => {
    expect(lerFaturaInter(arquivo(linha()))).toEqual([
      {
        data: '2026-12-05',
        descricao: 'LOJA FICTICIA',
        categoria: 'Compras',
        parcela: null,
        valor: 3557,
        chave: expect.any(String),
      },
    ])
  })

  it('aceita arquivo sem BOM, com LF e linhas em branco no fim', () => {
    expect(lerFaturaInter(`${CABECALHO}\n${linha()}\n\n\n`)).toHaveLength(1)
  })

  it('normaliza os espaços da descrição', () => {
    expect(ler({ descricao: '  MERCADO   FICTICIO \u00A0  CIDADE ' }).descricao).toBe(
      'MERCADO FICTICIO CIDADE',
    )
  })

  it('mantém vírgula dentro da descrição', () => {
    expect(ler({ descricao: 'BAR, FICTICIO' }).descricao).toBe('BAR, FICTICIO')
  })

  it.each([
    ['R$ 35,57', 3557],
    ['R$\u00A035,57', 3557],
    ['R$\u202F35,57', 3557],
    ['-R$ 0,05', -5],
    ['-R$\u00A00,05', -5],
    ['R$ 0,00', 0],
    ['-R$ 0,00', 0],
    ['R$ 1.234,56', 123456],
    ['R$ 1.000.000,01', 100000001],
    ['R$ 0,29', 29],
  ])('converte %j em centavos', (valor, centavos) => {
    expect(ler({ valor }).valor).toBe(centavos)
  })

  it.each(['35,57', 'R$ 35.57', 'R$ 35,5', 'R$ 1234,56', 'R$ 1.23,45', 'R$ -1,00', '', 'R$ abc'])(
    'recusa o valor %j',
    (valor) => {
      expect(() => ler({ valor })).toThrow('Linha 2: valor inválido')
    },
  )

  it('recusa valor fora do intervalo seguro', () => {
    expect(() => ler({ valor: 'R$ 999.999.999.999.999.999,00' })).toThrow('Linha 2: valor inválido')
  })

  it.each(['31/02/2026', '2026-12-05', '5/12/2026', '01/13/2026', ''])(
    'recusa a data %j',
    (data) => {
      expect(() => ler({ data })).toThrow('Linha 2: data inválida')
    },
  )

  it('aceita 29 de fevereiro em ano bissexto', () => {
    expect(ler({ data: '29/02/2028' }).data).toBe('2028-02-29')
  })

  it('reconhece a parcela', () => {
    expect(ler({ tipo: 'Parcela 4/10' }).parcela).toEqual({ numero: 4, total: 10 })
  })

  it.each(['Parcela 0/10', 'Parcela 11/10', 'Parcela 4', 'Outra coisa', ''])(
    'recusa o tipo %j',
    (tipo) => {
      expect(() => ler({ tipo })).toThrow('Linha 2: tipo inválido')
    },
  )

  it.each([
    ['TRANSPORTE', 'Transporte'],
    ['SUPERMERCADO', 'Supermercado'],
    ['RESTAURANTES', 'Restaurantes'],
    ['SAUDE', 'Saúde'],
    ['SERVICOS', 'Serviços'],
    ['COMPRAS', 'Compras'],
    ['OUTROS', 'Outros'],
    ['VIAGEM', 'Outros'],
    ['CONSTRUCTOR', 'Outros'],
    ['', 'Outros'],
  ])('mapeia a categoria %j para %s', (categoria, esperada) => {
    expect(ler({ categoria }).categoria).toBe(esperada)
  })

  it('recusa descrição vazia', () => {
    expect(() => ler({ descricao: '   ' })).toThrow('Linha 2: descrição vazia')
  })

  it('informa o número da linha do arquivo', () => {
    const texto = arquivo(linha(), '', linha({ valor: 'x' }))
    expect(() => lerFaturaInter(texto)).toThrow('Linha 4: valor inválido')
    try {
      lerFaturaInter(texto)
    } catch (erro) {
      expect(erro).toBeInstanceOf(ErroDaFatura)
      expect((erro as ErroDaFatura).linha).toBe(4)
    }
  })

  it.each(['"05/12/2026","LOJA"', `${linha()},"extra"`])('recusa colunas a mais ou a menos', (l) => {
    expect(() => lerFaturaInter(arquivo(linha(), l))).toThrow('Linha 3: esperadas 5 colunas')
  })

  it('recusa aspas sem fechar', () => {
    expect(() => lerFaturaInter(arquivo(linha(), '"05/12/2026,"LOJA'))).toThrow('Linha 3')
  })

  it.each([
    'Data,Valor',
    '"Data","Lançamento","Categoria","Tipo"',
    '"Data","Valor","Categoria","Tipo","Lançamento"',
    linha(),
  ])('recusa o cabeçalho %j', (cabecalho) => {
    expect(() => lerFaturaInter(`${cabecalho}\n${linha()}`)).toThrow('Cabeçalho inválido')
  })

  it.each(['', '\uFEFF', '  \n \n'])('recusa arquivo vazio %j', (texto) => {
    expect(() => lerFaturaInter(texto)).toThrow('vazio')
  })

  it('recusa arquivo só com o cabeçalho', () => {
    expect(() => lerFaturaInter(arquivo())).toThrow('nenhum item')
  })

  it('limita a quantidade de itens', () => {
    const itens = (n: number) => arquivo(...Array<string>(n).fill(linha()))
    expect(lerFaturaInter(itens(LIMITE_DE_ITENS))).toHaveLength(LIMITE_DE_ITENS)
    expect(() => lerFaturaInter(itens(LIMITE_DE_ITENS + 1))).toThrow('limite')
  })
})

describe('chave de reimportação', () => {
  const chaves = (...linhas: string[]) =>
    lerFaturaInter(arquivo(...linhas)).map((item) => item.chave)

  it('é a mesma ao reler o arquivo, mesmo com as linhas em outra ordem', () => {
    const a = linha()
    const b = linha({ descricao: 'PADARIA FICTICIA', valor: 'R$ 8,00' })
    expect(chaves(a, b, a).sort()).toEqual(chaves(a, a, b).sort())
  })

  it('distingue itens idênticos na mesma fatura', () => {
    expect(new Set(chaves(linha(), linha(), linha())).size).toBe(3)
  })

  it('mantém as chaves já existentes quando surge mais um item idêntico', () => {
    expect(chaves(linha(), linha()).slice(0, 1)).toEqual(chaves(linha()))
  })

  it.each<Campos>([
    { data: '06/12/2026' },
    { descricao: 'OUTRA LOJA' },
    { valor: 'R$ 35,58' },
    { valor: '-R$ 35,57' },
    { tipo: 'Parcela 1/2' },
  ])('muda quando muda %o', (campos) => {
    expect(chaves(linha(campos))).not.toEqual(chaves(linha()))
  })

  it('distingue o número e o total da parcela', () => {
    const tipos = ['Parcela 4/10', 'Parcela 5/10', 'Parcela 4/12']
    expect(new Set(chaves(...tipos.map((tipo) => linha({ tipo })))).size).toBe(3)
  })

  it('ignora categoria, espaços, maiúsculas e acentos', () => {
    expect(chaves(linha({ descricao: 'loja   fictícia', categoria: 'OUTROS' }))).toEqual(
      chaves(linha()),
    )
  })
})

describe('ehPagamentoDeFatura', () => {
  it.each(['PAGAMENTO ON LINE', '  Pagamento   on line ', 'PAGAMENTO FICTICIO'])(
    'reconhece "%s" com valor negativo',
    (descricao) => expect(ehPagamentoDeFatura({ descricao, valor: -100000 })).toBe(true),
  )

  it.each([
    ['PAGAMENTO ON LINE', 100000],
    ['PAGAMENTO ON LINE', 0],
    ['ESTORNO LOJA FICTICIA', -3000],
    ['ESTORNO DE PAGAMENTO', -3000],
  ])('não reconhece "%s" de %i centavos', (descricao, valor) =>
    expect(ehPagamentoDeFatura({ descricao, valor })).toBe(false),
  )
})
