import type { Lancamento } from './tipos'

/** O que pode entrar na exclusão em lote: o mesmo que pode ser excluído um a um. */
export const podeSelecionar = (item: Lancamento) => item.podeEditar && !item.previsto

/** O mesmo limite de `POST /api/lancamentos/excluir`, que recusa o pedido inteiro acima disso. */
export const MAXIMO_EM_LOTE = 2000
