import { FaturaEntity } from '@domains/importacao/entity'
import type {
  ImportarFaturaInteractorDependencies,
  InputImportarFatura,
  ItemImportado,
  ItemVinculado,
} from '@domains/importacao/interfaces'
import { importarFaturaSchema } from '@domains/importacao/schemas'
import { ParcelaEntity } from '@domains/lancamentos/entity'
import { ajustarDivisao, dividir, podeSerContaFixa, type Divisao } from '@financeiro/dominio'
import type { HttpResponse } from '@protocols/http'
import { paraDivisao } from '@shared/gasto/divisao'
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
    const escolhidos: (ItemImportado & { contaFixaId?: number })[] = []
    const contasEscolhidas = new Set<number>()
    for (const { chave, incluir, divisao = soMeu, contaFixaId } of itens) {
      if (!incluir) continue
      const item = fatura.itens.get(chave)!
      if (contaFixaId !== undefined) {
        if (!podeSerContaFixa(item) || contasEscolhidas.has(contaFixaId)) {
          return presenter.badRequest(NAO_CONFERE, ['itens'])
        }
        contasEscolhidas.add(contaFixaId)
        // A divisão é a da conta, lida dentro da transação
        escolhidos.push({ chave, item, divisao: soMeu, contaFixaId })
        continue
      }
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

      // Tudo é conferido antes da primeira gravação: a recusa não desfaz nada
      const avulsos: ItemImportado[] = []
      const vinculados: ItemVinculado[] = []
      const contaIds = novos.flatMap(({ contaFixaId }) => contaFixaId ?? [])
      await repositorios.importacoes.travarContas(usuario, mes, contaIds)
      const contas =
        contaIds.length > 0 ? await repositorios.importacoes.contasDoMes(usuario, mes) : []
      for (const { contaFixaId, ...novo } of novos) {
        if (contaFixaId === undefined) {
          avulsos.push(novo)
          continue
        }
        const conta = contas.find(({ id }) => id === contaFixaId)
        if (!conta) return null
        const divisao = ajustarDivisao(paraDivisao(conta), novo.item.valor)
        vinculados.push({ ...novo, divisao, conta })
      }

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
          avulsos.map((novo) => {
            const conferencia = conferencias.get(novo.chave)
            if (conferencia?.parcelaPrevista !== 'confirmada') return novo
            return { ...novo, item: { ...novo.item, categoria: conferencia.categoria } }
          }),
        )
        await repositorios.importacoes.vincular(usuario, mes, vinculados)
      }
      return {
        importados: novos.length,
        jaImportados: escolhidos.length - novos.length,
        vinculados: vinculados.length,
      }
    })
    if (!resultado) return presenter.badRequest(NAO_CONFERE, ['itens'])
    return presenter.created({ mes, ...resultado })
  }
}
