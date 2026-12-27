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
