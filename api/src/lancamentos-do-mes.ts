import type { Prisma } from './gerado/prisma/client'
import { diaNoMes } from '@shared/mes'
import type { UsuarioLogado } from '@shared/usuario'
import { contasFixasVisiveis, filtroDoUsuario } from '@infra/database/visibilidade'

const comPagador = { pagoPor: { select: { papel: true } } } satisfies Prisma.LancamentoInclude

/**
 * Lançamentos do mês que a pessoa pode ver. Em mês futuro, junta as contas fixas
 * que ainda vão virar lançamento, marcadas como previstas. Só consulta: a
 * previsão não grava lançamento, mês gerado nem percentual.
 *
 * O id do previsto é um texto (`previsto-` e o id da conta fixa), para não se
 * confundir com o de um lançamento: as rotas de editar e excluir respondem 404.
 * `percentualDono` é o do mês consultado.
 */
export async function lancamentosDoMes(
  banco: Prisma.TransactionClient,
  usuario: UsuarioLogado,
  mes: string,
  percentualDono: number,
  mesAtual: string,
) {
  const gravados = await banco.lancamento.findMany({
    where: { AND: [{ mes }, await filtroDoUsuario(banco, usuario)] },
    include: comPagador,
    orderBy: [{ data: 'asc' }, { id: 'asc' }],
  })
  const reais = gravados.map((lancamento) => ({ ...lancamento, previsto: false }))
  if (mes <= mesAtual) return reais

  const contas = await banco.contaFixa.findMany({
    where: {
      AND: [
        contasFixasVisiveis(usuario, percentualDono),
        // Mês já registrado (gerado ou pulado) não se repete
        { ativa: true, mesInicio: { lte: mes }, meses: { none: { mes } } },
      ],
    },
    include: comPagador,
    orderBy: { id: 'asc' },
  })
  const previstos = contas.map((conta) => ({
    id: `previsto-${conta.id}`,
    contaFixaId: conta.id,
    pagoPorId: conta.pagoPorId,
    pagoPor: conta.pagoPor,
    data: diaNoMes(mes, conta.diaVencimento),
    mes,
    descricao: conta.descricao,
    categoria: conta.categoria,
    formaPagamento: conta.formaPagamento,
    valorCentavos: conta.valorCentavos,
    divisao: conta.divisao,
    parteDonoCentavos: conta.parteDonoCentavos,
    parteOutraCentavos: conta.parteOutraCentavos,
    previsto: true,
  }))

  // A ordenação é estável: no mesmo dia, os gravados vêm antes
  return [...reais, ...previstos].sort((a, b) => a.data.getTime() - b.data.getTime())
}
