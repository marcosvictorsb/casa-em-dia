import type { Banco } from './banco'
import type { Prisma } from './gerado/prisma/client'
import type { UsuarioLogado } from './sessao'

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
  const dono = usuario.papel === 'DONO'
  return {
    casaId: usuario.casaId,
    OR: [
      { pagoPorId: usuario.id },
      { divisao: 'MEIO' },
      { divisao: 'PROPORCIONAL', mes: { notIn: mesesSemMinhaParte } },
      { divisao: dono ? 'SO_DONO' : 'SO_OUTRA' },
      {
        divisao: 'PERSONALIZADO',
        [dono ? 'parteDonoCentavos' : 'parteOutraCentavos']: { not: 0 },
      },
    ],
  }
}

/** O filtro acima, já com os meses de 0% lidos do banco para quem está logado. */
export async function filtroDoUsuario(banco: Banco, usuario: UsuarioLogado) {
  const semMinhaParte = await banco.percentual.findMany({
    where: { casaId: usuario.casaId, percentualDono: usuario.papel === 'DONO' ? 0 : 10000 },
    select: { mes: true },
  })
  return lancamentosVisiveis(
    usuario,
    semMinhaParte.map((percentual) => percentual.mes),
  )
}
