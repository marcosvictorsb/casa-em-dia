import {
  calcularAcerto,
  dividir,
  saldoDoAcerto,
  type Divisao,
  type Pessoa,
} from '@financeiro/dominio'
import { PercentualRepository } from '@domains/percentual/repository'
import type { Prisma } from './gerado/prisma/client'
import { lancamentosDoMes } from './lancamentos-do-mes'
import { pessoaDoPapel } from '@shared/pessoa'
import { paraDivisao } from '@shared/gasto/divisao'
import type { UsuarioLogado } from '@shared/usuario'

/**
 * Gastos do mês que a pessoa pode ver, o acerto entre as duas e o que já foi
 * pago. Mês futuro é previsão: inclui as contas fixas previstas e não pode ser
 * marcado como pago. Entra no acerto só o gasto em que quem não pagou tem parte, e esses as
 * duas pessoas veem: por isso o resultado é igual para as duas.
 */
export async function acertoDoMes(
  banco: Prisma.TransactionClient,
  usuario: UsuarioLogado,
  mes: string,
  mesAtual: string,
) {
  const previsao = mes > mesAtual
  const percentualDono = await new PercentualRepository(banco).doMes(usuario, mes)
  const lancamentos = await lancamentosDoMes(banco, usuario, mes, percentualDono, mesAtual)
  const gastos = lancamentos.map((lancamento) => ({
    id: lancamento.id,
    data: lancamento.data.toISOString().slice(0, 10),
    descricao: lancamento.descricao,
    categoria: lancamento.categoria,
    contaFixa: lancamento.contaFixaId !== null,
    valor: lancamento.valorCentavos,
    pagoPor: pessoaDoPapel(lancamento.pagoPor.papel),
    divisao: paraDivisao(lancamento) as Divisao,
    previsto: lancamento.previsto,
  }))

  const dosDois = gastos.filter((gasto) => {
    const naoPagou: Pessoa = gasto.pagoPor === 'dono' ? 'outra' : 'dono'
    return dividir(gasto.valor, gasto.divisao, percentualDono)[naoPagou] !== 0
  })
  const acerto = calcularAcerto(dosDois, percentualDono)

  const registrados = await banco.pagamentoAcerto.findMany({
    where: { casaId: usuario.casaId, mes },
    include: { de: { select: { papel: true } } },
    orderBy: [{ pagoEm: 'asc' }, { id: 'asc' }],
  })
  const pagamentos = registrados.map((pagamento) => ({
    id: pagamento.id,
    de: pessoaDoPapel(pagamento.de.papel),
    valor: pagamento.valorCentavos,
    data: pagamento.pagoEm.toISOString().slice(0, 10),
    // Só quem recebe registra, então quem registrou é quem não passou o dinheiro
    podeDesfazer: pagamento.deId !== usuario.id,
  }))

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
