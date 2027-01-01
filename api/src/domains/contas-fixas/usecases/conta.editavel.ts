import { ContaFixaEntity } from '@domains/contas-fixas/entity'
import type { IContaFixaRepository } from '@domains/contas-fixas/interfaces'
import type { HttpResponse } from '@protocols/http'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'

/**
 * Id da URL que a pessoa pode alterar. Conta invisível responde 404, como se não
 * existisse. Visível mas paga pelo outro, 403.
 */
export async function contaEditavel(
  { contas, presenter }: { contas: IContaFixaRepository; presenter: IPresenter },
  usuario: UsuarioLogado,
  texto: unknown,
  percentualDono: number,
): Promise<{ id: number } | { recusa: HttpResponse }> {
  const id = ContaFixaEntity.idDe(texto)
  const achada = id === null ? null : await contas.buscarVisivel(usuario, percentualDono, id)
  if (id === null || !achada) return { recusa: presenter.notFound('Conta fixa não encontrada') }
  if (achada.pagoPorId !== usuario.id) {
    return { recusa: presenter.forbidden('Somente quem paga pode editar ou desativar') }
  }
  return { id }
}
