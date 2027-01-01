import { ContaFixaEntity } from '@domains/contas-fixas/entity'
import type { IPresenter } from '@protocols/presenter'

export const inicioAntigoDemais = (presenter: IPresenter) =>
  presenter.badRequest(
    `O mês de início pode ser de até ${ContaFixaEntity.MESES_PARA_TRAS} meses atrás`,
    ['mesInicio'],
  )
