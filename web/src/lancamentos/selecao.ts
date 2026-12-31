import type { Lancamento } from './tipos'

/** O que pode entrar na exclusão em lote: o mesmo que pode ser excluído um a um. */
export const podeSelecionar = (item: Lancamento) => item.podeEditar && !item.previsto
