import argon2 from 'argon2'
import { z } from 'zod'
import type { Banco } from '@infra/database/banco'

const PESSOAS = ['DONO', 'OUTRA'] as const

const texto = z.string().trim().min(1).max(100)
const email = z.string().trim().toLowerCase().max(191).pipe(z.email())
/** Regra de toda senha nova, na criação dos usuários e na troca. */
export const senhaNova = z.string().min(10).max(200)

const esquema = z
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

/** Cria a casa e os dois usuários a partir das variáveis do .env. */
export async function criarCasaComUsuarios(banco: Banco, ambiente: NodeJS.ProcessEnv) {
  const lido = esquema.safeParse(ambiente)
  if (!lido.success) {
    const nomes = [...new Set(lido.error.issues.map((problema) => problema.path.join('.')))]
    throw new Error(
      `Preencha no .env: ${nomes.join(', ')}. ` +
        'Os e-mails devem ser válidos e diferentes, e as senhas ter 10 caracteres ou mais.',
    )
  }
  if ((await banco.usuario.count()) > 0) {
    throw new Error('Já existem usuários neste banco. Nada foi alterado.')
  }

  const dados = lido.data
  const usuarios = await Promise.all(
    PESSOAS.map(async (papel) => ({
      papel,
      nome: dados[`USUARIO_${papel}_NOME`],
      email: dados[`USUARIO_${papel}_EMAIL`],
      senhaHash: await argon2.hash(dados[`USUARIO_${papel}_SENHA`]),
    })),
  )
  // Escrita aninhada: o Prisma grava tudo em uma transação
  await banco.casa.create({ data: { nome: dados.CASA_NOME, usuarios: { create: usuarios } } })
}
