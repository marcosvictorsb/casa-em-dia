import type { DadosDaReserva, RendaEntity, Reserva } from '@domains/privados/entity'
import type { IRendaRepository, IReservaRepository } from '@domains/privados/interfaces'
import type { UsuarioLogado } from '@shared/usuario'

type Gravado<T> = T & { usuarioId: number }

function semDono<T>(gravado: Gravado<T>): T {
  const dado: Partial<Gravado<T>> = { ...gravado }
  delete dado.usuarioId
  return dado as T
}

/** Repository em memória, separado por usuário como o do banco. */
export class RendaRepositoryMock implements IRendaRepository {
  gravadas: Gravado<RendaEntity>[] = []
  private proximo = 1

  private achar({ id }: UsuarioLogado, mes: string) {
    return this.gravadas.find((renda) => renda.usuarioId === id && renda.mes === mes)
  }

  async doMes(usuario: UsuarioLogado, mes: string) {
    const renda = this.achar(usuario, mes)
    return renda ? [semDono<RendaEntity>(renda)] : []
  }

  async ultimaAte(usuario: UsuarioLogado, mes: string) {
    const meses = Array.from({ length: 24 }, (_, i) => {
      const data = new Date(`${mes}-01T00:00:00Z`)
      data.setUTCMonth(data.getUTCMonth() - i)
      return data.toISOString().slice(0, 7)
    })
    for (const anterior of meses) {
      const [renda] = await this.doMes(usuario, anterior)
      if (renda) return renda
    }
    return null
  }

  async salvar(usuario: UsuarioLogado, mes: string, valorCentavos: number) {
    let renda = this.achar(usuario, mes)
    if (renda) renda.valorCentavos = valorCentavos
    else {
      renda = { id: this.proximo++, mes, valorCentavos, usuarioId: usuario.id }
      this.gravadas.push(renda)
    }
    return semDono<RendaEntity>(renda)
  }

  async excluir(usuario: UsuarioLogado, mes: string) {
    const renda = this.achar(usuario, mes)
    this.gravadas = this.gravadas.filter((gravada) => gravada !== renda)
    return Boolean(renda)
  }
}

export class ReservaRepositoryMock implements IReservaRepository {
  gravadas: Gravado<Reserva>[] = []
  private proximo = 1

  async doMes({ id }: UsuarioLogado, mes: string) {
    return this.gravadas
      .filter((reserva) => reserva.usuarioId === id && reserva.mes === mes)
      .map((reserva) => semDono<Reserva>(reserva))
  }

  async criar(usuario: UsuarioLogado, dados: DadosDaReserva) {
    const reserva = { id: this.proximo++, ...dados, usuarioId: usuario.id }
    this.gravadas.push(reserva)
    return semDono<Reserva>(reserva)
  }

  async atualizar(usuario: UsuarioLogado, id: number, dados: DadosDaReserva) {
    const reserva = this.gravadas.find((r) => r.id === id && r.usuarioId === usuario.id)
    if (reserva) Object.assign(reserva, dados)
    return Boolean(reserva)
  }

  async excluir(usuario: UsuarioLogado, id: number) {
    const antes = this.gravadas.length
    this.gravadas = this.gravadas.filter((r) => r.id !== id || r.usuarioId !== usuario.id)
    return this.gravadas.length < antes
  }
}
