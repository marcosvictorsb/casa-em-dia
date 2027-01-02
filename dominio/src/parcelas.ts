import { chaveDaLoja } from './descricao'
import { dividir, type Divisao } from './divisao'
import type { Parcela } from './fatura'
import { exigirCentavos } from './valores'

/**
 * Maior diferença aceita entre o valor previsto e o da fatura. Os centavos
 * variam entre as parcelas porque o total nem sempre divide em partes iguais.
 */
export const TOLERANCIA_DA_PARCELA_EM_CENTAVOS = 99

/** O que identifica uma parcela, venha ela da fatura ou de uma previsão. */
export interface ParcelaComparavel {
  /** Data da compra original, AAAA-MM-DD */
  data: string
  descricao: string
  /** Em centavos inteiros */
  valor: number
  parcela: Parcela
}

export interface ParcelaPrevista extends ParcelaComparavel {
  /** Mês da fatura, AAAA-MM */
  mes: string
  divisao: Divisao
  categoria?: string
  /** Id do lançamento de que a previsão saiu. As previsões dele repetem o valor. */
  origem?: number
}

export type Conciliacao<I, P> =
  /** O item é a parcela prevista: atualizar a prevista em vez de criar */
  | { item: I; situacao: 'confirma'; prevista: P }
  /** Não há previsão para o item */
  | { item: I; situacao: 'nova' }
  /** Há mais de uma resposta possível: a pessoa precisa escolher */
  | { item: I; situacao: 'ambigua'; candidatas: P[] }

function somarMeses(mes: string, quantos: number): string {
  const [ano, numero] = mes.split('-').map(Number) as [number, number]
  return new Date(Date.UTC(ano, numero - 1 + quantos, 1)).toISOString().slice(0, 7)
}

/**
 * Previsões das parcelas seguintes (N+1 até M) de um item parcelado, uma por
 * mês, repetindo o valor, a divisão e a data da compra. Não olha o que já
 * existe: para gravar, use `planejarProjecoes`.
 */
export function projetarParcelas(origem: ParcelaPrevista): ParcelaPrevista[] {
  const { mes, data, descricao, valor, divisao, categoria, origem: id } = origem
  const { numero, total } = origem.parcela
  exigirCentavos(valor)
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) throw new Error('Mês inválido (use AAAA-MM)')
  if (!Number.isInteger(numero) || !Number.isInteger(total) || numero < 1 || numero > total) {
    throw new Error('Parcela inválida')
  }
  // Só confere as partes personalizadas: o percentual não interfere nisso
  dividir(valor, divisao, 0)
  // Não existe lançamento sem valor
  if (valor === 0) return []

  return Array.from({ length: total - numero }, (_, i) => ({
    mes: somarMeses(mes, i + 1),
    data,
    descricao,
    valor,
    parcela: { numero: numero + i + 1, total },
    divisao,
    ...(categoria === undefined ? {} : { categoria }),
    ...(id === undefined ? {} : { origem: id }),
  }))
}

/**
 * Divisão de uma parcela prevista aplicada ao valor que veio na fatura. Só a
 * personalizada muda: a outra pessoa mantém a sua parte e o dono da casa fica
 * com a diferença.
 */
export function ajustarDivisao(divisao: Divisao, valor: number): Divisao {
  exigirCentavos(valor)
  if (divisao.tipo !== 'personalizado') return divisao
  const { parteDono, parteOutra } = divisao
  const resto = valor - parteOutra
  // Sem parte do dono, ou sem saldo para absorver a diferença, tudo é da outra
  if (parteDono === 0 || (resto !== 0 && Math.sign(resto) !== Math.sign(valor))) {
    return { tipo: 'personalizado', parteDono: 0, parteOutra: valor }
  }
  return { tipo: 'personalizado', parteDono: resto, parteOutra }
}

/** A fatura pode trazer a loja com ou sem o final "CIDADE BRA". */
function mesmaLoja(a: string, b: string): boolean {
  if (a === b) return true
  const [curta, longa] = a.length < b.length ? [a, b] : [b, a]
  return longa.endsWith(' BRA') && longa.startsWith(`${curta} `)
}

interface No<T> {
  original: T
  posicao: number
  loja: string
}

const no = <T extends ParcelaComparavel>(original: T, posicao: number): No<T> => ({
  original,
  posicao,
  loja: chaveDaLoja(original.descricao),
})

function mesmaCompra(a: No<ParcelaComparavel>, b: No<ParcelaComparavel>): boolean {
  const [x, y] = [a.original, b.original]
  return (
    x.data === y.data &&
    x.parcela.numero === y.parcela.numero &&
    x.parcela.total === y.parcela.total &&
    Math.sign(x.valor) === Math.sign(y.valor)
  )
}

/** Itens e previstas ligados entre si, direta ou indiretamente. */
function agrupar<I, P>(itens: I[], previstas: P[], liga: (i: I, p: P) => boolean) {
  const grupos: { itens: I[]; previstas: P[] }[] = []
  const vistos = new Set<I>()
  for (const inicial of itens) {
    if (vistos.has(inicial)) continue
    const grupo = { itens: [inicial], previstas: [] as P[] }
    vistos.add(inicial)
    // A lista de itens cresce durante o percurso
    for (const item of grupo.itens) {
      for (const prevista of previstas) {
        if (grupo.previstas.includes(prevista) || !liga(item, prevista)) continue
        grupo.previstas.push(prevista)
        for (const outro of itens) {
          if (vistos.has(outro) || !liga(outro, prevista)) continue
          vistos.add(outro)
          grupo.itens.push(outro)
        }
      }
    }
    if (grupo.previstas.length > 0) grupos.push(grupo)
  }
  return grupos
}

const dentroDaTolerancia = (a: ParcelaComparavel, b: ParcelaComparavel) =>
  Math.abs(a.valor - b.valor) <= TOLERANCIA_DA_PARCELA_EM_CENTAVOS

type Criterio = (a: No<ParcelaComparavel>, b: No<ParcelaComparavel>) => boolean

const identicas: Criterio = (a, b) =>
  mesmaCompra(a, b) && a.loja === b.loja && a.original.valor === b.original.valor

const centavosDiferentes: Criterio = (a, b) =>
  mesmaCompra(a, b) && a.loja === b.loja && dentroDaTolerancia(a.original, b.original)

/** O critério mais fraco: nunca decide sozinho. */
const comecoDaLoja: Criterio = (a, b) =>
  mesmaCompra(a, b) && mesmaLoja(a.loja, b.loja) && dentroDaTolerancia(a.original, b.original)

/** Do mais forte ao mais fraco */
const CRITERIOS = [identicas, centavosDiferentes, comecoDaLoja]

const resumoDaPrevista = ({ loja, original }: No<ParcelaPrevista>) => [
  loja,
  original.valor,
  original.mes,
  original.categoria,
  original.divisao,
]

const todosIguais = <T>(lista: T[], resumo: (elemento: T) => unknown[]) =>
  new Set(lista.map((elemento) => JSON.stringify(resumo(elemento)))).size === 1

/**
 * Diz, para cada item de uma fatura, qual parcela prevista ele confirma.
 *
 * Correspondem a mesma data de compra, número, total e sinal, com diferença de
 * valor dentro da tolerância. Só confirma com a loja idêntica, resolvendo antes
 * os valores idênticos. Loja que apenas começa igual e termina em " BRA", ou
 * escolha que mudaria o resultado, sai como ambígua.
 *
 * Passe só previstas ainda não confirmadas e itens ainda não importados. Cada
 * prevista confirma no máximo um item. O resultado segue a ordem dos itens.
 * Para decidir o que projetar, use `planejarProjecoes`, e não esta função.
 */
export function conciliarParcelas<
  I extends Omit<ParcelaComparavel, 'parcela'> & { parcela: Parcela | null },
  P extends ParcelaPrevista,
>(itens: readonly I[], previstas: readonly P[]): Conciliacao<I, P>[] {
  const resultado = itens.map((item): Conciliacao<I, P> => ({ item, situacao: 'nova' }))
  let itensLivres = itens.flatMap((item, posicao) =>
    item.parcela ? [no(item as I & ParcelaComparavel, posicao)] : [],
  )
  let previstasLivres = previstas.map(no)
  const emDuvida = new Set<No<P>>()

  for (const liga of CRITERIOS) {
    for (const grupo of agrupar(itensLivres, previstasLivres, liga)) {
      const itensIguais = todosIguais(grupo.itens, (i) => [i.loja, i.original.valor])
      const previstasIguais = todosIguais(grupo.previstas, resumoDaPrevista)
      // Qualquer forma de formar os pares dá o mesmo resultado
      const indiferente =
        (itensIguais && previstasIguais) ||
        (itensIguais && grupo.itens.length >= grupo.previstas.length) ||
        (previstasIguais && grupo.previstas.length >= grupo.itens.length)
      const resolvido =
        liga !== comecoDaLoja &&
        indiferente &&
        grupo.previstas.every((p) => !emDuvida.has(p) && grupo.itens.every((i) => liga(i, p)))

      const doGrupo = [...grupo.itens].sort((a, b) => a.posicao - b.posicao)
      const candidatas = [...grupo.previstas].sort((a, b) => a.posicao - b.posicao)

      if (resolvido) {
        doGrupo.slice(0, candidatas.length).forEach((item, i) => {
          const prevista = candidatas[i]!
          resultado[item.posicao] = {
            item: item.original,
            situacao: 'confirma',
            prevista: prevista.original,
          }
          itensLivres = itensLivres.filter((livre) => livre !== item)
          previstasLivres = previstasLivres.filter((livre) => livre !== prevista)
        })
      } else {
        for (const item of doGrupo) {
          resultado[item.posicao] = {
            item: item.original,
            situacao: 'ambigua',
            candidatas: candidatas.map((p) => p.original),
          }
        }
        candidatas.forEach((p) => emDuvida.add(p))
        itensLivres = itensLivres.filter((livre) => !doGrupo.includes(livre))
      }
    }
  }

  return resultado
}

export interface ProjecaoAmbigua<E> {
  /** Previsão que não foi criada */
  parcela: ParcelaPrevista
  /** Parcelas que talvez já sejam ela */
  candidatas: (E | ParcelaPrevista)[]
}

/**
 * Decide quais previsões gravar para os itens parcelados novos de uma importação.
 *
 * `novas` são os itens que vão virar lançamento como compra nova. `existentes`
 * são TODAS as parcelas já gravadas, reais e previstas, sem as deste lote. Uma
 * correspondência significa apenas "não criar": nada do que existe é alterado.
 * Na dúvida, a previsão não é criada e volta em `ambiguas`.
 *
 * As parcelas mais adiantadas projetam primeiro, para que 4/10 e 5/10 da mesma
 * compra no mesmo arquivo não gerem previsões em dobro. Itens de mesmo número
 * são compras diferentes.
 *
 * Limitação: estorno à vista ou antecipação não cancela previsões já criadas.
 */
export function planejarProjecoes<E extends ParcelaComparavel>(
  novas: readonly ParcelaPrevista[],
  existentes: readonly E[],
): { criar: ParcelaPrevista[]; ambiguas: ProjecaoAmbigua<E>[] } {
  const conhecidas: (E | ParcelaPrevista)[] = [...existentes, ...novas]
  const emDuvida = new Set<E | ParcelaPrevista>()
  const criar: ParcelaPrevista[] = []
  const ambiguas: ProjecaoAmbigua<E>[] = []
  const numeros = [...new Set(novas.map((nova) => nova.parcela.numero))].sort((a, b) => b - a)

  for (const numero of numeros) {
    // Previsões já reportadas: não voltam por outra parcela da mesma compra
    const reportadas = ambiguas.map((ambigua, i) => no(ambigua.parcela, i))
    let livres = novas
      .filter((nova) => nova.parcela.numero === numero)
      .flatMap(projetarParcelas)
      .map(no)
      .filter((projecao) => !reportadas.some((r) => comecoDaLoja(projecao, r)))
    let candidatas = conhecidas.map(no)

    for (const liga of CRITERIOS) {
      for (const grupo of agrupar(livres, candidatas, liga)) {
        const sobram = grupo.itens.length > grupo.previstas.length
        const resolvido =
          liga !== comecoDaLoja &&
          (!sobram || todosIguais(grupo.itens, resumoDaPrevista)) &&
          grupo.previstas.every(
            (p) => !emDuvida.has(p.original) && grupo.itens.every((i) => liga(i, p)),
          )

        if (resolvido) {
          // Cada parcela existente cobre uma previsão só
          const cobertas = grupo.itens.slice(0, grupo.previstas.length)
          const usadas = grupo.previstas.slice(0, cobertas.length)
          livres = livres.filter((livre) => !cobertas.includes(livre))
          candidatas = candidatas.filter((c) => !usadas.includes(c))
        } else {
          for (const { original } of grupo.itens) {
            ambiguas.push({ parcela: original, candidatas: grupo.previstas.map((p) => p.original) })
          }
          grupo.previstas.forEach((p) => emDuvida.add(p.original))
          livres = livres.filter((livre) => !grupo.itens.includes(livre))
        }
      }
    }

    const criadas = livres.map((livre) => livre.original)
    criar.push(...criadas)
    conhecidas.push(...criadas)
  }

  return { criar: criar.sort((a, b) => a.parcela.numero - b.parcela.numero), ambiguas }
}
