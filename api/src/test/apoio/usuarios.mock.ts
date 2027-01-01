import type { UsuarioLogado } from '@shared/usuario'

export const dono: UsuarioLogado = {
  id: 1,
  casaId: 10,
  papel: 'DONO',
  nome: 'Pessoa Um',
  email: 'um@exemplo.com',
}

export const outra: UsuarioLogado = {
  id: 2,
  casaId: 10,
  papel: 'OUTRA',
  nome: 'Pessoa Dois',
  email: 'dois@exemplo.com',
}
