import { calcularSobra, dividir, type Gasto } from '@financeiro/dominio'
import type { IRendaRepository, IReservaRepository } from '@domains/privados/interfaces'
import { pessoaDoPapel } from '@shared/pessoa'
import type { UsuarioLogado } from '@shared/usuario'

interface DadosDoMes {
  mes: string
  mesAtual: string
  /** Os do mês que a pessoa pode ver. */
  gastos: Gasto[]
  percentualDono: number
}

/**
 * Minha parte, salário, reservas e sobra do mês. Só consulta dados do próprio
 * usuário do token. Usado no resumo e no acompanhamento, para os valores baterem.
 */
export async function calcularDadosDaPessoa(
  { rendas, reservas }: { rendas: IRendaRepository; reservas: IReservaRepository },
  usuario: UsuarioLogado,
  { mes, mesAtual, gastos, percentualDono }: DadosDoMes,
) {
  const pessoa = pessoaDoPapel(usuario.papel)
  // Do mês atual em diante, sem salário no mês vale o último informado
  const renda =
    mes < mesAtual
      ? (await rendas.doMes(usuario, mes))[0]
      : await rendas.ultimaAte(usuario, mes)
  const minhasReservas = await reservas.doMes(usuario, mes)
  const salario = renda?.valorCentavos ?? null
  const valoresReservados = minhasReservas.map((reserva) => reserva.valorCentavos)

  return {
    pessoa,
    minhaParte: gastos.reduce(
      (soma, gasto) => soma + dividir(gasto.valor, gasto.divisao, percentualDono)[pessoa],
      0,
    ),
    renda,
    salario,
    reservas: minhasReservas,
    totalReservas: valoresReservados.reduce((soma, valor) => soma + valor, 0),
    sobra:
      salario === null
        ? null
        : calcularSobra({
            pessoa,
            salario,
            gastos,
            percentualDono,
            reservas: valoresReservados,
          }),
  }
}
