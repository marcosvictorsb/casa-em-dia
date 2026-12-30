import Papa from 'papaparse'
import { chaveDaLoja, normalizarDescricao } from './descricao'

export type CategoriaDaFatura =
  | 'Supermercado'
  | 'Restaurantes'
  | 'Transporte'
  | 'Saúde'
  | 'Compras'
  | 'Serviços'
  | 'Outros'

export interface Parcela {
  numero: number
  total: number
}

export interface ItemDaFatura {
  /** AAAA-MM-DD */
  data: string
  descricao: string
  categoria: CategoriaDaFatura
  parcela: Parcela | null
  /** Em centavos inteiros. Negativo é estorno ou crédito. */
  valor: number
  /** Identifica o item para não duplicá-lo ao reimportar a fatura. */
  chave: string
}

/** Erro no conteúdo do arquivo, com mensagem que pode ser mostrada na tela. */
export class ErroDaFatura extends Error {
  constructor(
    mensagem: string,
    readonly linha?: number,
  ) {
    super(linha === undefined ? mensagem : `Linha ${linha}: ${mensagem}`)
    this.name = 'ErroDaFatura'
  }
}

export const LIMITE_DE_ITENS = 2000

const COLUNAS = ['Data', 'Lançamento', 'Categoria', 'Tipo', 'Valor']

const CATEGORIAS_DO_INTER = new Map<string, CategoriaDaFatura>([
  ['SUPERMERCADO', 'Supermercado'],
  ['RESTAURANTES', 'Restaurantes'],
  ['TRANSPORTE', 'Transporte'],
  ['SAUDE', 'Saúde'],
  ['COMPRAS', 'Compras'],
  ['SERVICOS', 'Serviços'],
  ['OUTROS', 'Outros'],
])

interface Registro {
  campos: string[]
  /** Linha do arquivo em que o registro começa. */
  linha: number
}

function separarRegistros(texto: string): Registro[] {
  const { data, errors } = Papa.parse<string[]>(texto.replace(/^\uFEFF/, ''), { delimiter: ',' })
  let proxima = 1
  const registros = data.map((campos) => {
    const linha = proxima
    // Um campo entre aspas pode conter quebras de linha
    proxima += campos.join('').split('\n').length
    return { campos, linha }
  })
  const erro = errors[0]
  if (erro) throw new ErroDaFatura('aspas inválidas', registros[erro.row ?? 0]?.linha)
  return registros.filter(({ campos }) => campos.some((campo) => campo.trim() !== ''))
}

function lerData(texto: string, linha: number): string {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto.trim())
  if (partes) {
    const [, dia, mes, ano] = partes
    const data = `${ano}-${mes}-${dia}`
    // Datas como 31/02 viram outro dia na conversão, ou são inválidas
    const convertida = new Date(`${data}T00:00:00Z`)
    if (!Number.isNaN(convertida.getTime()) && convertida.toISOString().startsWith(data)) {
      return data
    }
  }
  throw new ErroDaFatura('data inválida (use DD/MM/AAAA)', linha)
}

/** "-R$ 1.234,56" vira -123456, sem passar por ponto flutuante. */
function lerValor(texto: string, linha: number): number {
  // \s também casa com o espaço não separável
  const partes = /^(-?)R\$\s*(\d{1,3}(?:\.\d{3})*),(\d{2})$/.exec(texto.trim())
  if (partes) {
    const [, sinal, reais = '', centavos] = partes
    const absoluto = Number(reais.replaceAll('.', '') + centavos)
    if (Number.isSafeInteger(absoluto)) return sinal && absoluto !== 0 ? -absoluto : absoluto
  }
  throw new ErroDaFatura('valor inválido (use o formato R$ 1.234,56)', linha)
}

function lerParcela(texto: string, linha: number): Parcela | null {
  const tipo = normalizarDescricao(texto)
  if (tipo === 'Compra à vista') return null
  const partes = /^Parcela (\d{1,3})\/(\d{1,3})$/.exec(tipo)
  if (partes) {
    const numero = Number(partes[1])
    const total = Number(partes[2])
    if (numero >= 1 && numero <= total) return { numero, total }
  }
  throw new ErroDaFatura('tipo inválido (use "Compra à vista" ou "Parcela 1/10")', linha)
}

/**
 * Pagamento da fatura anterior, como "PAGAMENTO ON LINE". Não é gasto nem
 * estorno: importado, abateria o total do mês.
 */
export function ehPagamentoDeFatura({
  descricao,
  valor,
}: Pick<ItemDaFatura, 'descricao' | 'valor'>): boolean {
  return valor < 0 && chaveDaLoja(descricao).startsWith('PAGAMENTO')
}

/**
 * Lê o CSV da fatura do cartão Inter.
 * A chave de cada item usa data, loja, valor, parcela e a ordem de ocorrência
 * entre itens idênticos, para que compras repetidas não se percam.
 */
export function lerFaturaInter(texto: string): ItemDaFatura[] {
  const [cabecalho, ...registros] = separarRegistros(texto)
  if (!cabecalho) throw new ErroDaFatura('O arquivo está vazio')
  if (
    cabecalho.campos.length !== COLUNAS.length ||
    COLUNAS.some((coluna, i) => cabecalho.campos[i]?.trim() !== coluna)
  ) {
    throw new ErroDaFatura(`Cabeçalho inválido. Esperado: ${COLUNAS.join(', ')}`)
  }
  if (registros.length === 0) throw new ErroDaFatura('A fatura não tem nenhum item')
  if (registros.length > LIMITE_DE_ITENS) {
    throw new ErroDaFatura(`A fatura passa do limite de ${LIMITE_DE_ITENS} itens`)
  }

  const ocorrencias = new Map<string, number>()

  return registros.map(({ campos, linha }) => {
    if (campos.length !== COLUNAS.length) {
      throw new ErroDaFatura(`esperadas ${COLUNAS.length} colunas`, linha)
    }
    const [textoData, textoDescricao, textoCategoria, textoTipo, textoValor] = campos as [
      string,
      string,
      string,
      string,
      string,
    ]
    const data = lerData(textoData, linha)
    const descricao = normalizarDescricao(textoDescricao)
    if (!descricao) throw new ErroDaFatura('descrição vazia', linha)
    const categoria = CATEGORIAS_DO_INTER.get(chaveDaLoja(textoCategoria)) ?? 'Outros'
    const parcela = lerParcela(textoTipo, linha)
    const valor = lerValor(textoValor, linha)

    const identidade = [data, chaveDaLoja(descricao), valor, parcela?.numero, parcela?.total]
    const base = JSON.stringify(identidade)
    const ocorrencia = (ocorrencias.get(base) ?? 0) + 1
    ocorrencias.set(base, ocorrencia)
    const chave = JSON.stringify([...identidade, ocorrencia])

    return { data, descricao, categoria, parcela, valor, chave }
  })
}
