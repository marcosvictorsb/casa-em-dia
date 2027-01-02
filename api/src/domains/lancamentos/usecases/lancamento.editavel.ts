import { LancamentoEntity } from '@domains/lancamentos/entity'
import type { ILancamentoRepository } from '@domains/lancamentos/interfaces'
import type { HttpResponse } from '@protocols/http'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'

export const NAO_ENCONTRADO = 'Lançamento não encontrado'
export const SO_QUEM_PAGOU = 'Somente quem pagou pode editar ou excluir'

/**
 * Id da URL que a pessoa pode alterar. Lançamento invisível responde 404, como se
 * não existisse. Visível mas pago pelo outro, 403.
 */
export async function lancamentoEditavel(
  { lancamentos, presenter }: { lancamentos: ILancamentoRepository; presenter: IPresenter },
  usuario: UsuarioLogado,
  texto: unknown,
): Promise<{ id: number; mesTravado: string | null } | { recusa: HttpResponse }> {
  const id = LancamentoEntity.idDe(texto)
  const achado = id === null ? null : await lancamentos.buscarVisivel(usuario, id)
  if (id === null || !achado) return { recusa: presenter.notFound(NAO_ENCONTRADO) }
  if (achado.pagoPorId !== usuario.id) return { recusa: presenter.forbidden(SO_QUEM_PAGOU) }
  // O mês de uma conta fixa já está resolvido: fora dele, ela se repetiria em dobro
  return { id, mesTravado: achado.contaFixaId ? achado.mes : null }
}
