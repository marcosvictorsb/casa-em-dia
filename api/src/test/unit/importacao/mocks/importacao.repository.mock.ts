import type { LancamentoDoHistorico } from '@domains/importacao/entity'
import type { IImportacaoRepository, ItemImportado } from '@domains/importacao/interfaces'
import type { LancamentoParcelado } from '@domains/lancamentos/entity'
import type { UsuarioLogado } from '@shared/usuario'

type Gravado = ItemImportado & { usuarioId: number; mes: string }

/** Importações em memória. O histórico é o que o teste puser, por usuário. */
export class ImportacaoRepositoryMock implements IImportacaoRepository {
  gravados: Gravado[] = []
  historicos = new Map<number, LancamentoDoHistorico[]>()

  async chavesImportadas(usuario: UsuarioLogado, chaves: string[]) {
    return new Set(
      this.gravados
        .filter((item) => item.usuarioId === usuario.id && chaves.includes(item.chave))
        .map((item) => item.chave),
    )
  }

  /** O que o teste puser, por usuário. */
  parceladosDe = new Map<number, LancamentoParcelado[]>()

  async parcelados(usuario: UsuarioLogado) {
    return this.parceladosDe.get(usuario.id) ?? []
  }

  async historico(usuario: UsuarioLogado) {
    return this.historicos.get(usuario.id) ?? []
  }

  async gravar(usuario: UsuarioLogado, mes: string, itens: ItemImportado[]) {
    this.gravados.push(...itens.map((item) => ({ ...item, usuarioId: usuario.id, mes })))
  }
}

// Dados fictícios
export const fatura = (...linhas: string[]) =>
  ['"Data","Lançamento","Categoria","Tipo","Valor"', ...linhas].join('\n')
export const linha = (loja: string, valor: string) =>
  `"15/12/2026","${loja}","SUPERMERCADO","Compra à vista","${valor}"`
export const TEXTO = fatura(linha('MERCADO FICTICIO', 'R$ 100,00'), linha('ITEM ZERADO', 'R$ 0,00'))
