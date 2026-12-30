import { chaveDaLoja } from './descricao'
import type { Divisao, Pessoa } from './divisao'
import { exigirPessoa } from './valores'

export interface MarcacaoAnterior {
  /** AAAA-MM-DD */
  data: string
  descricao: string
  divisao: Divisao
}

export type DivisaoSugerida = Exclude<Divisao, { tipo: 'personalizado' }>

/**
 * Sugere a divisão de um item pela marcação mais recente da mesma loja.
 * Na dúvida, o item fica só de quem importa, portanto privado: sem histórico,
 * com marcações diferentes na data mais recente ou com valor personalizado.
 */
export function sugerirDivisao(
  descricao: string,
  historico: MarcacaoAnterior[],
  quemImporta: Pessoa = 'dono',
): DivisaoSugerida {
  exigirPessoa(quemImporta)
  const padrao: DivisaoSugerida = { tipo: quemImporta === 'dono' ? 'soDono' : 'soOutra' }

  const loja = chaveDaLoja(descricao)
  const daLoja = historico.filter((marcacao) => chaveDaLoja(marcacao.descricao) === loja)
  const ultimaData = daLoja.reduce((maior, { data }) => (data > maior ? data : maior), '')
  const tipos = new Set(
    daLoja.filter(({ data }) => data === ultimaData).map(({ divisao }) => divisao.tipo),
  )

  const [tipo] = tipos
  if (tipos.size !== 1 || !tipo || tipo === 'personalizado') return padrao
  return { tipo }
}
