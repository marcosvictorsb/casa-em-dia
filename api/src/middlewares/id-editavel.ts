import type { Response } from 'express'
import { MAXIMO } from '@shared/limites'
import type { UsuarioLogado } from '@shared/usuario'

/**
 * Id da URL que a pessoa pode alterar. `buscar` precisa usar o filtro de
 * visibilidade: invisível responde 404, como se não existisse. Visível mas pago
 * pelo outro, 403.
 */
export async function idEditavel(
  usuario: UsuarioLogado,
  texto: unknown,
  buscar: (id: number) => Promise<{ pagoPorId: number } | null>,
  mensagens: { naoEncontrado: string; proibido: string },
  res: Response,
): Promise<number | null> {
  const id = Number(texto)
  const achado = Number.isInteger(id) && id > 0 && id <= MAXIMO ? await buscar(id) : null
  if (!achado) {
    res.status(404).json({ erro: mensagens.naoEncontrado })
    return null
  }
  if (achado.pagoPorId !== usuario.id) {
    res.status(403).json({ erro: mensagens.proibido })
    return null
  }
  return id
}
