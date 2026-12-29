import { dividir, formatarCentavos, type Divisao, type Pessoa } from '@financeiro/dominio'
import type { FormaPagamento, Lancamento, Membro, ResumoDoMes } from './tipos'

export const FORMAS: Record<FormaPagamento, string> = {
  cartao: 'Cartão',
  pix: 'Pix',
  debito: 'Débito',
  dinheiro: 'Dinheiro',
  descontoEmFolha: 'Desconto em folha',
}

export const MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

/** "Dezembro 2026", para títulos e para o seletor. */
export const tituloDoMes = (mes: string) => `${MESES[Number(mes.slice(5)) - 1]} ${mes.slice(0, 4)}`

export const nomeDoMes = (mes: string) => `${MESES[Number(mes.slice(5)) - 1]} de ${mes.slice(0, 4)}`

/** "2026-12-05" -> "05 dez". Sem Date, para o fuso não trocar o dia. */
export const dataCurta = (data: string) =>
  `${data.slice(8)} ${MESES[Number(data.slice(5, 7)) - 1]?.slice(0, 3).toLowerCase()}`

/** "2026-12-05" -> "05/12/2026". */
export const dataCompleta = (data: string) => data.split('-').reverse().join('/')

/** Hoje no fuso de quem usa, como AAAA-MM-DD. */
export function hoje(): string {
  const agora = new Date()
  const dois = (numero: number) => String(numero).padStart(2, '0')
  return `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`
}

const indiceDoMes = (mes: string) => Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5)) - 1

/** Quantos meses `ate` está depois de `de`. Negativo se estiver antes. */
export const mesesDepois = (de: string, ate: string) => indiceDoMes(ate) - indiceDoMes(de)

export function mesVizinho(mes: string, passo: 1 | -1): string {
  const total = indiceDoMes(mes) + passo
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

export const outraPessoa = (pessoa: Pessoa): Pessoa => (pessoa === 'dono' ? 'outra' : 'dono')

export const nomeDe = (membros: Membro[], pessoa: Pessoa) =>
  membros.find((membro) => membro.pessoa === pessoa)?.nome ?? 'outra pessoa'

/** Tipo de divisão em que o gasto é todo de uma pessoa. */
export const tipoSoDe = (pessoa: Pessoa) => (pessoa === 'dono' ? 'soDono' : 'soOutra')

/** { dono: "70", outra: "30" } */
export function percentuaisDe(percentualDono: number): Record<Pessoa, string> {
  const partes = dividir(10000, { tipo: 'proporcional' }, percentualDono)
  const texto = (pontos: number) => (pontos / 100).toLocaleString('pt-BR')
  return { dono: texto(partes.dono), outra: texto(partes.outra) }
}

/** "70/30", com o dono primeiro. */
export function rotuloDoPercentual(percentualDono: number): string {
  const { dono, outra } = percentuaisDe(percentualDono)
  return `${dono}/${outra}`
}

export function seloDaDivisao(
  divisao: Divisao,
  eu: Pessoa,
  membros: Membro[],
  percentualDono: number,
): string {
  switch (divisao.tipo) {
    case 'proporcional':
      return rotuloDoPercentual(percentualDono)
    case 'meio':
      return '50/50'
    case 'personalizado':
      return 'Personalizado'
    default:
      return divisao.tipo === tipoSoDe(eu) ? 'Só meu' : `De ${nomeDe(membros, outraPessoa(eu))}`
  }
}

export type Filtro = 'todos' | 'divididos' | 'meus' | 'daOutra' | 'cartao'

export function passaNoFiltro(
  lancamento: Lancamento,
  filtro: Filtro,
  eu: Pessoa,
  percentualDono: number,
): boolean {
  switch (filtro) {
    case 'todos':
      return true
    case 'divididos': {
      const partes = dividir(lancamento.valor, lancamento.divisao, percentualDono)
      return partes.dono !== 0 && partes.outra !== 0
    }
    case 'meus':
      return lancamento.divisao.tipo === tipoSoDe(eu)
    case 'daOutra':
      return lancamento.divisao.tipo === tipoSoDe(outraPessoa(eu))
    case 'cartao':
      return lancamento.formaPagamento === 'cartao'
  }
}

/**
 * A outra pessoa não vê: segue a mesma regra da API, pelo tipo de divisão e não
 * pelo valor arredondado.
 */
export function ehPrivado(
  lancamento: Pick<Lancamento, 'pagoPor' | 'divisao'>,
  eu: Pessoa,
  percentualDono: number,
): boolean {
  if (lancamento.pagoPor !== eu) return false
  const ela = outraPessoa(eu)
  const { divisao } = lancamento
  switch (divisao.tipo) {
    case 'meio':
      return false
    case 'proporcional':
      return percentualDono === (ela === 'dono' ? 0 : 10000)
    case 'personalizado':
      return (ela === 'dono' ? divisao.parteDono : divisao.parteOutra) === 0
    default:
      return divisao.tipo === tipoSoDe(eu)
  }
}

/** Valor e percentual do gasto que cabem a quem está logado. */
export function minhaParte(
  lancamento: Pick<Lancamento, 'valor' | 'divisao'>,
  eu: Pessoa,
  percentualDono: number,
) {
  const valor = dividir(lancamento.valor, lancamento.divisao, percentualDono)[eu]
  // O gasto nunca é zero. O percentual é só para leitura, sem casas decimais.
  return { valor, percentual: Math.round((valor / lancamento.valor) * 100) }
}

const NOMES_DOS_CAMPOS: Record<string, string> = {
  data: 'data',
  mes: 'mês de referência',
  descricao: 'descrição',
  categoria: 'categoria',
  formaPagamento: 'forma de pagamento',
  valor: 'valor',
  pagoPor: 'quem pagou',
  divisao: 'divisão',
  diaVencimento: 'dia do vencimento',
  mesInicio: 'mês de início',
  valorCentavos: 'valor',
  percentualDono: 'percentual',
}

/** A mensagem da API, seguida dos campos que ela apontou. */
export function mensagemComCampos({ message, campos }: { message: string; campos?: string[] }) {
  const nomes = campos?.map((nome) => NOMES_DOS_CAMPOS[nome.split('.')[0]!] ?? nome) ?? []
  return nomes.length ? `${message} (${[...new Set(nomes)].join(', ')})` : message
}

export const semAcento = (texto: string) =>
  texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** O que falta passar, do ponto de vista de quem está logado. */
export function fraseDoSaldo(
  saldo: { de: Pessoa | null; para: Pessoa | null; falta: number; quitado: boolean },
  eu: Pessoa,
  membros: Membro[],
  previsao = false,
): string {
  if (saldo.quitado) return 'Nada a passar'
  const valor = formatarCentavos(saldo.falta)
  return saldo.de === eu
    ? `Você ${previsao ? 'vai passar' : 'passa'} ${valor} para ${nomeDe(membros, outraPessoa(eu))}`
    : `${nomeDe(membros, outraPessoa(eu))} ${previsao ? 'vai te passar' : 'te passa'} ${valor}`
}

/** De onde vem o saldo mostrado: o acerto do mês e o que já foi registrado. */
export function explicacaoDoSaldo(
  { mes, previsao, acerto, saldo, pagamentos }: ResumoDoMes,
  membros: Membro[],
): string {
  if (previsao) {
    return `Previsão de ${nomeDoMes(mes)}, com o que já está lançado e as contas fixas previstas.`
  }
  if (!saldo.quitado && saldo.de !== acerto.de) {
    return `Os pagamentos registrados passam do acerto de ${nomeDoMes(mes)}. A diferença precisa ser devolvida.`
  }
  // Pagamento no sentido contrário ao do acerto: ficou de quando o saldo era outro
  if (!saldo.quitado && acerto.para && pagamentos.some((p) => p.de === acerto.para)) {
    return `O saldo de ${nomeDoMes(mes)} inclui a devolução de um pagamento anterior de ${nomeDe(membros, acerto.para)} para ${nomeDe(membros, acerto.de!)}.`
  }
  return `Saldo de ${nomeDoMes(mes)}, já descontado o que foi pago.`
}

/** O abatimento é subtraído. Se for negativo (estorno), soma. */
export function textoDoAbatimento(total: number): string {
  if (total === 0) return formatarCentavos(0)
  return total > 0 ? `- ${formatarCentavos(total)}` : `+ ${formatarCentavos(-total)}`
}
