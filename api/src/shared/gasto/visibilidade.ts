import type { UsuarioLogado } from '@shared/usuario'
import type { TipoDivisao } from '../../gerado/prisma/client'

/**
 * A regra de `infra/database/visibilidade.ts` para o que é calculado e não está
 * no banco, como as parcelas previstas. Mude as duas juntas.
 * `percentualDono` é o do mês em que o gasto aparece.
 */
export function veGasto(
  usuario: UsuarioLogado,
  gasto: {
    pagoPorId: number
    divisao: TipoDivisao
    parteDonoCentavos: number | null
    parteOutraCentavos: number | null
  },
  percentualDono: number,
): boolean {
  if (gasto.pagoPorId === usuario.id) return true
  const dono = usuario.papel === 'DONO'
  switch (gasto.divisao) {
    case 'MEIO':
      return true
    case 'SO_DONO':
      return dono
    case 'SO_OUTRA':
      return !dono
    case 'PERSONALIZADO':
      return (dono ? gasto.parteDonoCentavos : gasto.parteOutraCentavos) !== 0
    case 'PROPORCIONAL':
      return percentualDono !== (dono ? 0 : 10000)
  }
}
