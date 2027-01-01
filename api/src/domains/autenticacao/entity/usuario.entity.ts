import { pessoaDoPapel } from '@shared/pessoa'
import type { UsuarioLogado } from '@shared/usuario'
import type { Papel } from '../../../gerado/prisma/client'

/** Usado só para conferir a senha. Nunca vai em resposta nem em log. */
export interface UsuarioComSenha extends UsuarioLogado {
  senhaHash: string
}

export interface NovoUsuario {
  papel: Papel
  nome: string
  email: string
  senhaHash: string
}

/** O que a tela recebe sobre quem está logado. */
export function usuarioPublico({
  nome,
  email,
  papel,
}: Pick<UsuarioLogado, 'nome' | 'email' | 'papel'>) {
  return { nome, email, pessoa: pessoaDoPapel(papel) }
}
