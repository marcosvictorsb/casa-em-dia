import type { Divisao, Pessoa } from '@financeiro/dominio'
import type { FormaPagamento } from '../lancamentos/tipos'
import type { NomeDoIcone } from './icones'

export const CORES_DA_PESSOA: Record<Pessoa, string> = {
  dono: 'bg-dono-suave text-dono-texto',
  outra: 'bg-outra-suave text-outra-texto',
}

export const ICONES_DAS_FORMAS: Record<FormaPagamento, NomeDoIcone> = {
  cartao: 'credit_card',
  pix: 'qr_code_2',
  debito: 'account_balance',
  dinheiro: 'payments',
  descontoEmFolha: 'receipt_long',
}

const ICONES_DAS_CATEGORIAS: Record<string, NomeDoIcone> = {
  Moradia: 'home',
  Contas: 'bolt',
  Supermercado: 'shopping_cart',
  Restaurantes: 'restaurant',
  Transporte: 'directions_car',
  Saúde: 'medication',
  Compras: 'shopping_bag',
  Serviços: 'handyman',
}

export const iconeDaCategoria = (categoria: string): NomeDoIcone =>
  ICONES_DAS_CATEGORIAS[categoria] ?? 'category'

export const ICONES_DA_DIVISAO: Record<Divisao['tipo'], NomeDoIcone> = {
  proporcional: 'group',
  meio: 'balance',
  soDono: 'person',
  soOutra: 'person',
  personalizado: 'tune',
}
