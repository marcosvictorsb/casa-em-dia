import { FaturaEntity } from '@domains/importacao/entity'
import type {
  InputPrevisualizarFatura,
  PrevisualizarFaturaInteractorDependencies,
} from '@domains/importacao/interfaces'
import { previsualizarFaturaSchema } from '@domains/importacao/schemas'
import { chaveDaLoja, sugerirDivisao } from '@financeiro/dominio'
import type { HttpResponse } from '@protocols/http'
import { pessoaDoPapel } from '@shared/pessoa'
import { camposComErro } from '@shared/validacao'

/** Mostra o que há no arquivo. Não grava nada, nem fixa o percentual. */
export class PrevisualizarFaturaInteractor {
  constructor(private params: PrevisualizarFaturaInteractorDependencies) {}

  async execute({ usuario, corpo }: InputPrevisualizarFatura): Promise<HttpResponse> {
    const { importacoes, percentuais, presenter } = this.params
    const lido = previsualizarFaturaSchema.safeParse(corpo)
    if (!lido.success) {
      return presenter.badRequest('Confira o mês e o arquivo', camposComErro(lido.error))
    }
    const { mes, texto } = lido.data
    const leitura = FaturaEntity.ler(texto)
    if ('erro' in leitura) return presenter.badRequest(leitura.erro, ['texto'])
    const { fatura } = leitura

    const importadas = await importacoes.chavesImportadas(usuario, [...fatura.itens.keys()])
    const historico = FaturaEntity.historicoPorLoja(await importacoes.historico(usuario))
    const eu = pessoaDoPapel(usuario.papel)
    const percentualDono = await percentuais.doMes(usuario, mes)
    return presenter.ok({
      mes,
      percentualDono,
      ignorados: fatura.ignorados,
      itens: [...fatura.itens].map(([chave, item]) => ({
        chave,
        data: item.data,
        descricao: item.descricao,
        categoria: item.categoria,
        parcela: item.parcela,
        valor: item.valor,
        divisao: sugerirDivisao(
          item.descricao,
          historico.get(chaveDaLoja(item.descricao)) ?? [],
          eu,
        ),
        jaImportado: importadas.has(chave),
      })),
    })
  }
}
