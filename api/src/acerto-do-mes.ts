import {
  calcularAcerto,
  dividir,
  saldoDoAcerto,
  type Divisao,
  type Pessoa,
} from '@financeiro/dominio'
import type { Prisma } from './gerado/prisma/client'
import { percentualDoMes } from './percentual'
import { pessoaDoPapel } from './pessoa'
import { paraDivisao } from './rotas/gasto'
import type { UsuarioLogado } from './sessao'
import { filtroDoUsuario } from './visibilidade'

/**
 * Gastos do mês que a pessoa pode ver, o acerto entre as duas e o que já foi
 * pago. Entra no acerto só o gasto em que quem não pagou tem parte, e esses as
 * duas pessoas veem: por isso o resultado é igual para as duas.
 */
export async function acertoDoMes(
  banco: Prisma.TransactionClient,
  usuario: UsuarioLogado,
  mes: string,
) {
  const percentualDono = await percentualDoMes(banco, usuario.casaId, mes)
  const lancamentos = await banco.lancamento.findMany({
    where: { AND: [{ mes }, await filtroDoUsuario(banco, usuario)] },
    include: { pagoPor: { select: { papel: true } } },
    orderBy: [{ data: 'asc' }, { id: 'asc' }],
  })
  const gastos = lancamentos.map((lancamento) => ({
    id: lancamento.id,
    data: lancamento.data.toISOString().slice(0, 10),
    descricao: lancamento.descricao,
    categoria: lancamento.categoria,
    contaFixa: lancamento.contaFixaId !== null,
    valor: lancamento.valorCentavos,
    pagoPor: pessoaDoPapel(lancamento.pagoPor.papel),
    divisao: paraDivisao(lancamento) as Divisao,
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
    percentualDono,
    gastos,
    acerto,
    pagamentos,
    saldo,
    podeMarcarComoPago: saldo.para === pessoaDoPapel(usuario.papel),
  }
}
