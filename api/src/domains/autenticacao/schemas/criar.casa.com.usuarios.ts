import { z } from 'zod'
import { senhaNova } from './senha.nova'

const texto = z.string().trim().min(1).max(100)
const email = z.string().trim().toLowerCase().max(191).pipe(z.email())

/** As variáveis do .env usadas para criar a casa. */
export const criarCasaComUsuariosSchema = z
  .object({
    CASA_NOME: texto,
    USUARIO_DONO_NOME: texto,
    USUARIO_DONO_EMAIL: email,
    USUARIO_DONO_SENHA: senhaNova,
    USUARIO_OUTRA_NOME: texto,
    USUARIO_OUTRA_EMAIL: email,
    USUARIO_OUTRA_SENHA: senhaNova,
  })
  .refine((dados) => dados.USUARIO_DONO_EMAIL !== dados.USUARIO_OUTRA_EMAIL, {
    path: ['USUARIO_OUTRA_EMAIL'],
  })
