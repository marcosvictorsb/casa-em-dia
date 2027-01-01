import { dividir, type Divisao } from '@financeiro/dominio'
import type { Gasto } from '@shared/gasto/campos'
import { colunasDaDivisao } from '@shared/gasto/divisao'
import { FORMAS_PAGAMENTO } from '@shared/opcoes'
import { pessoaDoPapel } from '@shared/pessoa'
import type { UsuarioLogado } from '@shared/usuario'

/**
 * Confere a divisão e a regra de que ninguém cria o que não poderia ver.
 * Devolve o motivo da recusa (sempre no campo `divisao`), ou nulo se puder.
 */
export function recusaDoGasto(usuario: UsuarioLogado, dados: Gasto, percentualDono: number) {
  const divisao: Divisao = dados.divisao
  let partes
  try {
    partes = dividir(dados.valor, divisao, percentualDono)
  } catch (erro) {
    return (erro as Error).message
  }

  const eu = pessoaDoPapel(usuario.papel)
  // Quem paga sempre vê. Pago pela outra pessoa, só com parte minha.
  if (dados.pagoPor !== eu && partes[eu] === 0) {
    return 'Você precisa ter parte em um gasto pago pela outra pessoa'
  }
  return null
}

/** Colunas a gravar. `pagoPorId` é o usuário da casa que corresponde a `dados.pagoPor`. */
export function colunasDoGasto(dados: Gasto, pagoPorId: number) {
  return {
    pagoPorId,
    descricao: dados.descricao,
    categoria: dados.categoria,
    formaPagamento: FORMAS_PAGAMENTO[dados.formaPagamento],
    valorCentavos: dados.valor,
    ...colunasDaDivisao(dados.divisao),
  }
}
