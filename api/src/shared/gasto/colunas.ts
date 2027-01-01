import { dividir, type Divisao } from '@financeiro/dominio'
import type { Response } from 'express'
import type { Banco } from '@infra/database/banco'
import { recusar } from '@protocols/recusar'
import type { Gasto } from '@shared/gasto/campos'
import { colunasDaDivisao } from '@shared/gasto/divisao'
import { FORMAS_PAGAMENTO } from '@shared/opcoes'
import { pessoaDoPapel } from '@shared/pessoa'
import type { UsuarioLogado } from '@shared/usuario'

/**
 * Confere a divisão e a regra de que ninguém cria o que não poderia ver, e
 * devolve as colunas a gravar. Responde o erro e devolve nulo se não puder.
 */
export async function colunasDoGasto(
  banco: Banco,
  usuario: UsuarioLogado,
  dados: Gasto,
  percentualDono: number,
  res: Response,
) {
  const divisao: Divisao = dados.divisao
  let partes
  try {
    partes = dividir(dados.valor, divisao, percentualDono)
  } catch (erro) {
    return recusar(res, (erro as Error).message, ['divisao'])
  }

  const eu = pessoaDoPapel(usuario.papel)
  // Quem paga sempre vê. Pago pela outra pessoa, só com parte minha.
  if (dados.pagoPor !== eu && partes[eu] === 0) {
    return recusar(res, 'Você precisa ter parte em um gasto pago pela outra pessoa', ['divisao'])
  }

  const pagador = await banco.usuario.findFirstOrThrow({
    where: { casaId: usuario.casaId, papel: dados.pagoPor === 'dono' ? 'DONO' : 'OUTRA' },
    select: { id: true },
  })
  return {
    pagoPorId: pagador.id,
    descricao: dados.descricao,
    categoria: dados.categoria,
    formaPagamento: FORMAS_PAGAMENTO[dados.formaPagamento],
    valorCentavos: dados.valor,
    ...colunasDaDivisao(divisao),
  }
}
