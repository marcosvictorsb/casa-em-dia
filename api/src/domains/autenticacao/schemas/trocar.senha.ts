import { z } from 'zod'
import { senhaNova } from './senha.nova'

export const trocarSenhaSchema = z.object({
  senhaAtual: z.string().min(1).max(200),
  novaSenha: senhaNova,
})

export type TrocaDeSenha = z.infer<typeof trocarSenhaSchema>
