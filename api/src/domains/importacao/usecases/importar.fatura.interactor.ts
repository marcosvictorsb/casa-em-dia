import { FaturaEntity } from '@domains/importacao/entity'
import type {
  ImportarFaturaInteractorDependencies,
  InputImportarFatura,
  ItemImportado,
} from '@domains/importacao/interfaces'
import { importarFaturaSchema } from '@domains/importacao/schemas'
import { ParcelaEntity } from '@domains/lancamentos/entity'
import { dividir, type Divisao } from '@financeiro/dominio'
import type { HttpResponse } from '@protocols/http'
import { camposComErro } from '@shared/validacao'

const NAO_CONFERE = 'A revisão não confere com o arquivo. Envie o arquivo de novo'

export class ImportarFaturaInteractor {
  constructor(private params: ImportarFaturaInteractorDependencies) {}

  async execute({ usuario, corpo }: InputImportarFatura): Promise<HttpResponse> {
    const { percentuais, transacao, presenter } = this.params
    const lido = importarFaturaSchema.safeParse(corpo)
    if (!lido.success) {
      return presenter.badRequest('Confira os dados da importação', camposComErro(lido.error))
    }
    const { mes, texto, itens } = lido.data
    const leitura = FaturaEntity.ler(texto)
    if ('erro' in leitura) return presenter.badRequest(leitura.erro, ['texto'])
    const { fatura } = leitura

    const vistas = new Set<string>()
    for (const { chave } of itens) {
      if (!fatura.itens.has(chave) || vistas.has(chave)) {
        return presenter.badRequest(NAO_CONFERE, ['itens'])
      }
      vistas.add(chave)
    }

    const percentualDono = await percentuais.doMes(usuario, mes)
    const soMeu: Divisao = { tipo: usuario.papel === 'DONO' ? 'soDono' : 'soOutra' }
    const escolhidos: ItemImportado[] = []
    for (const { chave, incluir, divisao = soMeu } of itens) {
      if (!incluir) continue
      const item = fatura.itens.get(chave)!
      try {
        dividir(item.valor, divisao, percentualDono)
      } catch (erro) {
        return presenter.badRequest(`${item.descricao}: ${(erro as Error).message}`, ['itens'])
      }
      escolhidos.push({ chave, item, divisao })
    }

    // Com a casa travada, duas confirmações ao mesmo tempo não duplicam itens
    const resultado = await transacao.executar(usuario.casaId, async (repositorios) => {
      // Todas as do arquivo, e não só as escolhidas: a conferência das parcelas
      // precisa dar o mesmo resultado que a prévia mostrou
      const importadas = await repositorios.importacoes.chavesImportadas(usuario, [
        ...fatura.itens.keys(),
      ])
      const novos = escolhidos.filter(({ chave }) => !importadas.has(chave))
      if (novos.length > 0) {
        const doMes = await repositorios.percentuais.doMes(usuario, mes)
        await repositorios.percentuais.fixar(usuario, mes, doMes)
        const parcelados = await repositorios.importacoes.parcelados(usuario)
        const conferencias = FaturaEntity.conferirParcelas(
          fatura,
          importadas,
          ParcelaEntity.prever(parcelados),
        )
        await repositorios.importacoes.gravar(
          usuario,
          mes,
          novos.map((novo) => {
            const conferencia = conferencias.get(novo.chave)
            if (conferencia?.parcelaPrevista !== 'confirmada') return novo
            return { ...novo, item: { ...novo.item, categoria: conferencia.categoria } }
          }),
        )
      }
      return { importados: novos.length, jaImportados: escolhidos.length - novos.length }
    })
    return presenter.created({ mes, ...resultado })
  }
}
