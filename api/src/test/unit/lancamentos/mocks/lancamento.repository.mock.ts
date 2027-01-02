import type { ContaAPrever, DadosDoLancamento, Lancamento } from '@domains/lancamentos/entity'
import type { ILancamentoRepository } from '@domains/lancamentos/interfaces'
import type { DaCasa, IPercentualRepositoryForaDeTransacao } from '@domains/percentual/interfaces'
import type { Pessoa } from '@financeiro/dominio'
import type { UsuarioLogado } from '@shared/usuario'
import { dono, outra } from '../../../apoio/usuarios.mock'
import { PercentualRepositoryMock } from '../../percentual/mocks/percentual.repository.mock'

export const dados = (mudancas: Partial<DadosDoLancamento> = {}): DadosDoLancamento => ({
  pagoPorId: dono.id,
  descricao: 'Mercado',
  categoria: 'Supermercado',
  formaPagamento: 'PIX',
  valorCentavos: 1000,
  divisao: 'PROPORCIONAL',
  parteDonoCentavos: null,
  parteOutraCentavos: null,
  data: new Date('2026-12-10'),
  mes: '2026-12',
  ...mudancas,
})

type Gravado = Lancamento & { id: number }

/**
 * Lançamentos em memória, de uma casa só. Quem não é o pagador vê só o que não é
 * `SO_DONO` nem `SO_OUTRA`: a regra completa é testada com o banco.
 */
export class LancamentoRepositoryMock implements ILancamentoRepository {
  lancamentos: Gravado[] = []
  contas: ContaAPrever[] = []
  private proximo = 1

  guardar(mudancas: Partial<DadosDoLancamento> = {}) {
    const novo = dados(mudancas)
    const papel = novo.pagoPorId === dono.id ? dono.papel : outra.papel
    const gravado: Gravado = {
      ...novo,
      id: this.proximo++,
      contaFixaId: null,
      chaveImportacao: null,
      parcelaNumero: null,
      parcelaTotal: null,
      pagoPor: { papel },
    }
    this.lancamentos.push(gravado)
    return gravado
  }

  private ve(usuario: UsuarioLogado, item: Lancamento) {
    return item.pagoPorId === usuario.id || !item.divisao.startsWith('SO_')
  }

  private doPagador(usuario: UsuarioLogado, id: number) {
    return this.lancamentos.find((item) => item.id === id && item.pagoPorId === usuario.id)
  }

  async visiveisDoMes(usuario: UsuarioLogado, mes: string) {
    return this.lancamentos.filter((item) => item.mes === mes && this.ve(usuario, item))
  }

  async parceladosDaCasa() {
    return this.lancamentos.filter((item) => item.parcelaNumero !== null)
  }

  async contasAPrever() {
    return this.contas
  }

  async travarVisivel(usuario: UsuarioLogado, id: number) {
    const [achado] = await this.visiveisPorIds(usuario, [id])
    return achado ?? null
  }

  async vincularContaFixa(usuario: UsuarioLogado, id: number, contaFixaId: number) {
    const item = this.doPagador(usuario, id)
    if (item) item.contaFixaId = contaFixaId
  }

  async visiveisPorIds(usuario: UsuarioLogado, ids: number[]) {
    return this.lancamentos.filter((item) => ids.includes(item.id) && this.ve(usuario, item))
  }

  async buscarVisivel(usuario: UsuarioLogado, id: number) {
    const [achado] = await this.visiveisPorIds(usuario, [id])
    return achado ?? null
  }

  async buscar(_usuario: UsuarioLogado, id: number) {
    return this.lancamentos.find((item) => item.id === id)!
  }

  async idDoPagador(_usuario: UsuarioLogado, pagador: Pessoa) {
    return pagador === 'dono' ? dono.id : outra.id
  }

  async criar(_usuario: UsuarioLogado, novos: DadosDoLancamento) {
    return this.guardar(novos)
  }

  async atualizarDoPagador(usuario: UsuarioLogado, id: number, novos: DadosDoLancamento) {
    const item = this.doPagador(usuario, id)
    if (item) Object.assign(item, novos)
    return item !== undefined
  }

  async excluirDoPagador(usuario: UsuarioLogado, id: number) {
    return (await this.excluirVariosDoPagador(usuario, [id])) > 0
  }

  async excluirVariosDoPagador(usuario: UsuarioLogado, ids: number[]) {
    const antes = this.lancamentos.length
    this.lancamentos = this.lancamentos.filter(
      (item) => !(ids.includes(item.id) && item.pagoPorId === usuario.id),
    )
    return antes - this.lancamentos.length
  }
}

export const corpo = (mudancas: object = {}) => ({
  data: '2026-12-10',
  descricao: 'Mercado',
  categoria: 'Supermercado',
  formaPagamento: 'pix',
  valor: 1000,
  pagoPor: 'dono',
  divisao: { tipo: 'proporcional' },
  ...mudancas,
})

export class PercentualForaDeTransacaoMock
  extends PercentualRepositoryMock
  implements IPercentualRepositoryForaDeTransacao
{
  async fixarComRepeticao(usuario: DaCasa, mes: string, percentualDono: number) {
    await this.fixar(usuario, mes, percentualDono)
  }
}
