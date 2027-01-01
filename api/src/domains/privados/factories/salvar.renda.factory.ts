import { SalvarRendaController } from '@domains/privados/controllers'
import { RendaRepository } from '@domains/privados/repository'
import { SalvarRendaInteractor } from '@domains/privados/usecases'
import { criarTransacaoDaCasa } from '@infra/database/transacao'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeSalvarRendaController({ banco }: Dependencias) {
  const interactor = new SalvarRendaInteractor({
    transacao: criarTransacaoDaCasa(banco, (tx) => ({
      rendas: new RendaRepository(tx),
    })),
    presenter: new Presenter(),
  })
  return new SalvarRendaController({ interactor })
}
