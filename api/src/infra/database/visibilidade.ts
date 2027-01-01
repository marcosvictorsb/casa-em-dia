import type { Prisma } from '../../gerado/prisma/client'
import type { UsuarioLogado } from '@shared/usuario'

/**
 * Filtro dos lançamentos que a pessoa pode ver: os que ela pagou e os pagos pela
 * outra em que ela tem parte. É uma lista do que pode aparecer, então o que não
 * se encaixa fica escondido. Toda consulta de lançamentos passa por aqui,
 * inclusive as de acerto e sobra.
 *
 * `mesesSemMinhaParte` são os meses em que o percentual deixa a pessoa com 0%.
 */
export function lancamentosVisiveis(
  usuario: UsuarioLogado,
  mesesSemMinhaParte: string[],
): Prisma.LancamentoWhereInput {
  return {
    casaId: usuario.casaId,
    OR: [
      ...visiveisEmQualquerMes(usuario),
      { divisao: 'PROPORCIONAL', mes: { notIn: mesesSemMinhaParte } },
    ],
  }
}

/**
 * A mesma regra para as contas fixas, que não têm mês: no cadastro vale o
 * percentual atual, e na previsão o do mês consultado.
 */
export function contasFixasVisiveis(
  usuario: UsuarioLogado,
  percentualDono: number,
): Prisma.ContaFixaWhereInput {
  const tenhoParte = percentualDono !== percentualSemParte(usuario)
  return {
    casaId: usuario.casaId,
    OR: [
      ...visiveisEmQualquerMes(usuario),
      ...(tenhoParte ? [{ divisao: 'PROPORCIONAL' as const }] : []),
    ],
  }
}

/** O que não depende do percentual. */
function visiveisEmQualquerMes(usuario: UsuarioLogado) {
  const dono = usuario.papel === 'DONO'
  return [
    { pagoPorId: usuario.id },
    { divisao: 'MEIO' as const },
    { divisao: dono ? ('SO_DONO' as const) : ('SO_OUTRA' as const) },
    {
      divisao: 'PERSONALIZADO' as const,
      [dono ? 'parteDonoCentavos' : 'parteOutraCentavos']: { not: 0 },
    },
  ]
}

/** Percentual do dono que deixa a pessoa com 0%. */
const percentualSemParte = (usuario: UsuarioLogado) => (usuario.papel === 'DONO' ? 0 : 10000)

/** O filtro acima, já com os meses de 0% lidos do banco para quem está logado. */
export async function filtroDoUsuario(banco: Prisma.TransactionClient, usuario: UsuarioLogado) {
  const semMinhaParte = await banco.percentual.findMany({
    where: { casaId: usuario.casaId, percentualDono: percentualSemParte(usuario) },
    select: { mes: true },
  })
  return lancamentosVisiveis(
    usuario,
    semMinhaParte.map((percentual) => percentual.mes),
  )
}
