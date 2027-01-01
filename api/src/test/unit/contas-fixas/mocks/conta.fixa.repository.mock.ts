import type { ContaFixaComMeses, DadosDaContaFixa } from '@domains/contas-fixas/entity'
import type { IContaFixaRepository, IGeracaoRepository } from '@domains/contas-fixas/interfaces'
import type { DaCasa } from '@domains/percentual/interfaces'
import type { Pessoa } from '@financeiro/dominio'
import type { UsuarioLogado } from '@shared/usuario'
import { dono, outra } from '../../../apoio/usuarios.mock'

export const dados = (mudancas: Partial<DadosDaContaFixa> = {}): DadosDaContaFixa => ({
  pagoPorId: dono.id,
  descricao: 'Aluguel',
  categoria: 'Moradia',
  formaPagamento: 'PIX',
  valorCentavos: 1000,
  divisao: 'PROPORCIONAL',
  parteDonoCentavos: null,
  parteOutraCentavos: null,
  diaVencimento: 10,
  mesInicio: '2026-12',
  ...mudancas,
})

/**
 * Contas em memória, de uma casa só. Quem não é o pagador vê só o que não é
 * `SO_DONO` nem `SO_OUTRA`: a regra completa é testada com o banco.
 */
export class ContaFixaRepositoryMock implements IContaFixaRepository, IGeracaoRepository {
  contas: ContaFixaComMeses[] = []
  /** Lançamentos criados pela geração. */
  lancamentos: { contaId: number; mes: string }[] = []

  guardar(mudancas: Partial<ContaFixaComMeses> = {}) {
    const conta = { ...dados(), id: this.contas.length + 1, ativa: true, meses: [], ...mudancas }
    this.contas.push(conta)
    return conta
  }

  private achar(id: number) {
    return this.contas.find((conta) => conta.id === id)
  }

  private comPagador(conta: ContaFixaComMeses) {
    const papel = conta.pagoPorId === dono.id ? dono.papel : outra.papel
    return { ...conta, pagoPor: { papel } }
  }

  private ve(usuario: UsuarioLogado, conta: ContaFixaComMeses) {
    return conta.pagoPorId === usuario.id || !conta.divisao.startsWith('SO_')
  }

  async visiveis(usuario: UsuarioLogado) {
    return this.contas.filter((c) => this.ve(usuario, c)).map((c) => this.comPagador(c))
  }

  async buscarVisivel(usuario: UsuarioLogado, _percentualDono: number, id: number) {
    const conta = this.achar(id)
    return conta && this.ve(usuario, conta) ? conta : null
  }

  async buscar(_usuario: UsuarioLogado, id: number) {
    return this.comPagador(this.achar(id)!)
  }

  async idDoPagador(_usuario: UsuarioLogado, pagador: Pessoa) {
    return pagador === 'dono' ? dono.id : outra.id
  }

  async criar(usuario: UsuarioLogado, novos: DadosDaContaFixa) {
    return this.buscar(usuario, this.guardar(novos).id)
  }

  async atualizarDoPagador(usuario: UsuarioLogado, id: number, novos: DadosDaContaFixa) {
    const conta = this.achar(id)
    if (conta?.pagoPorId !== usuario.id) return false
    Object.assign(conta, novos)
    return true
  }

  async desativarDoPagador(usuario: UsuarioLogado, id: number) {
    const conta = this.achar(id)
    if (conta?.pagoPorId === usuario.id) conta.ativa = false
  }

  async ativasIniciadas(_casa: DaCasa, mesAtual: string, contaId?: number) {
    return structuredClone(
      this.contas.filter(
        (c) => c.ativa && c.mesInicio <= mesAtual && (contaId === undefined || c.id === contaId),
      ),
    )
  }

  async travar(_casa: DaCasa, id: number) {
    return structuredClone(this.achar(id)!)
  }

  async registrarMeses(_casa: DaCasa, contaId: number, meses: string[]) {
    this.achar(contaId)!.meses.push(...meses.map((mes) => ({ mes })))
  }

  async criarLancamentos(_casa: DaCasa, conta: ContaFixaComMeses, meses: string[]) {
    this.lancamentos.push(...meses.map((mes) => ({ contaId: conta.id, mes })))
  }

  async ativar(_casa: DaCasa, id: number) {
    this.achar(id)!.ativa = true
  }
}
