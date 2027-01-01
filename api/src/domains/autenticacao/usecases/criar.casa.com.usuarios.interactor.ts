import type { CriarCasaComUsuariosInteractorDependencies } from '@domains/autenticacao/interfaces'
import { criarCasaComUsuariosSchema } from '@domains/autenticacao/schemas'
import { camposComErro } from '@shared/validacao'

const PESSOAS = ['DONO', 'OUTRA'] as const

/** Sem rota: é chamado pelo script criar-usuarios. Os erros são lançados. */
export class CriarCasaComUsuariosInteractor {
  constructor(private params: CriarCasaComUsuariosInteractorDependencies) {}

  async execute(ambiente: unknown) {
    const { usuarios, senhas } = this.params
    const lido = criarCasaComUsuariosSchema.safeParse(ambiente)
    if (!lido.success) {
      const nomes = camposComErro(lido.error)
      throw new Error(
        `Preencha no .env: ${nomes.join(', ')}. ` +
          'Os e-mails devem ser válidos e diferentes, e as senhas ter 10 caracteres ou mais.',
      )
    }
    if ((await usuarios.contar()) > 0) {
      throw new Error('Já existem usuários neste banco. Nada foi alterado.')
    }

    const dados = lido.data
    const novos = await Promise.all(
      PESSOAS.map(async (papel) => ({
        papel,
        nome: dados[`USUARIO_${papel}_NOME`],
        email: dados[`USUARIO_${papel}_EMAIL`],
        senhaHash: await senhas.hash(dados[`USUARIO_${papel}_SENHA`]),
      })),
    )
    await usuarios.criarCasa(dados.CASA_NOME, novos)
  }
}
