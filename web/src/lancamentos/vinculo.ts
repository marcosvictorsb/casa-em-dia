import type { ItemEmRevisao } from './tipos'

/** A conta fixa à qual o item vai ser vinculado. Só vale para o que vai ser importado. */
export const contaVinculada = (item: ItemEmRevisao) =>
  item.incluir && !item.jaImportado ? item.contaFixaId : null
