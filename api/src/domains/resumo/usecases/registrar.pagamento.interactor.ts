import type {
  InputRegistrarPagamento,
  RegistrarPagamentoInteractorDependencies,
} from '@domains/resumo/interfaces'
import { registrarPagamentoSchema } from '@domains/resumo/schemas'
import type { HttpResponse } from '@protocols/http'
import { diaEmSaoPaulo, mesEmSaoPaulo } from '@shared/mes'
import { camposComErro } from '@shared/validacao'
import { calcularAcertoDoMes } from './calcular.acerto.do.mes'

export class RegistrarPagamentoInteractor {
  constructor(private params: RegistrarPagamentoInteractorDependencies) {}

  async execute({ usuario, corpo }: InputRegistrarPagamento): Promise<HttpResponse> {
    const { transacao, gerarLancamentos, presenter, agora } = this.params
    const lido = registrarPagamentoSchema.safeParse(corpo)
    if (!lido.success) {
      return presenter.badRequest('Confira os dados do pagamento', camposComErro(lido.error))
    }
    const dados = lido.data
    const hoje = diaEmSaoPaulo(agora())
    const data = dados.data ?? hoje
    if (data > hoje) return presenter.badRequest('A data não pode ser futura', ['data'])
    const mesAtual = mesEmSaoPaulo(agora())
    if (dados.mes > mesAtual) {
      return presenter.conflict(
        'Este mês ainda é uma previsão. Marque o pagamento quando o mês chegar',
        ['mes'],
      )
    }
    await gerarLancamentos.execute({ casaId: usuario.casaId, mesAtual })

    // Conferir e gravar com a casa travada, para não registrar em dobro
    return transacao.executar(usuario.casaId, async (repositorios) => {
      const { saldo, podeMarcarComoPago } = await calcularAcertoDoMes(
        repositorios,
        usuario,
        dados.mes,
        mesAtual,
      )
      if (saldo.quitado) return presenter.conflict('Não há nada a pagar neste mês')
      if (!podeMarcarComoPago) {
        return presenter.forbidden('Somente quem recebe pode marcar como pago')
      }
      if (saldo.falta !== dados.faltaVista) {
        return presenter.conflict('O acerto mudou. Confira o valor e tente de novo')
      }
      if (dados.valor > saldo.falta) {
        return presenter.badRequest('O valor é maior do que o que falta', ['valor'])
      }
      const id = await repositorios.pagamentos.registrarRecebido(usuario, {
        mes: dados.mes,
        valorCentavos: dados.valor,
        pagoEm: new Date(data),
      })
      return presenter.created({ id })
    })
  }
}
