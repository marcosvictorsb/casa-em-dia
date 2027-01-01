import { calcularAcerto, saldoDoAcerto } from '@financeiro/dominio'
import { GastoDoMesEntity, PagamentoEntity } from '@domains/resumo/entity'
import type { RepositoriosDoAcerto } from '@domains/resumo/interfaces'
import { pessoaDoPapel } from '@shared/pessoa'
import type { UsuarioLogado } from '@shared/usuario'

/**
 * Gastos do mês que a pessoa pode ver, o acerto entre as duas e o que já foi
 * pago. Mês futuro é previsão: inclui as contas fixas previstas e não pode ser
 * marcado como pago. Entra no acerto só o gasto em que quem não pagou tem parte,
 * e esses as duas pessoas veem: por isso o resultado é igual para as duas.
 */
export async function calcularAcertoDoMes(
  { percentuais, lancamentos, pagamentos: repositorioDePagamentos }: RepositoriosDoAcerto,
  usuario: UsuarioLogado,
  mes: string,
  mesAtual: string,
) {
  const previsao = mes > mesAtual
  const percentualDono = await percentuais.doMes(usuario, mes)
  const doMes = await lancamentos.doMes(usuario, mes, percentualDono, mesAtual)
  const gastos = doMes.map((lancamento) => GastoDoMesEntity.doLancamento(lancamento))

  const dosDois = gastos.filter((gasto) => GastoDoMesEntity.entraNoAcerto(gasto, percentualDono))
  const acerto = calcularAcerto(dosDois, percentualDono)

  const registrados = await repositorioDePagamentos.doMes(usuario, mes)
  const pagamentos = registrados.map((pagamento) =>
    PagamentoEntity.paraResposta(pagamento, usuario),
  )

  const saldo = saldoDoAcerto(acerto, pagamentos)
  return {
    previsao,
    percentualDono,
    gastos,
    acerto,
    pagamentos,
    saldo,
    podeMarcarComoPago: !previsao && saldo.para === pessoaDoPapel(usuario.papel),
  }
}
