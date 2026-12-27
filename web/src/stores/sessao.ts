import { defineStore } from 'pinia'
import { ref } from 'vue'
import { ErroDaApi, pedir, SEM_CONEXAO, type Pedido } from '../api'

export interface Usuario {
  nome: string
  email: string
  pessoa: 'dono' | 'outra'
}

const SESSAO_ENCERRADA = 'Sua sessão terminou. Entre novamente.'

const semSessao = (erro: unknown) => erro instanceof ErroDaApi && erro.status === 401

/** O token fica no cookie httpOnly. Aqui só o que a API diz sobre quem entrou. */
export const useSessao = defineStore('sessao', () => {
  const usuario = ref<Usuario | null>(null)
  const verificada = ref(false)
  const erroAoVerificar = ref('')

  /** Pergunta à API quem está logado. Se falhar, tenta de novo na próxima vez. */
  async function verificar() {
    if (verificada.value) return
    erroAoVerificar.value = ''
    try {
      usuario.value = await pedir<Usuario>('/api/eu')
      verificada.value = true
    } catch (erro) {
      if (semSessao(erro)) verificada.value = true
      else erroAoVerificar.value = SEM_CONEXAO
    }
  }

  async function entrar(email: string, senha: string) {
    usuario.value = await pedir<Usuario>('/api/login', {
      metodo: 'POST',
      corpo: { email, senha },
    })
    verificada.value = true
    erroAoVerificar.value = ''
  }

  /** Só esquece o usuário se a API confirmar: o cookie não sai pela tela. */
  async function sair() {
    await pedir('/api/logout', { metodo: 'POST' })
    usuario.value = null
  }

  /** Para rotas que exigem login: um 401 limpa a sessão. */
  async function pedirLogado<T = void>(url: string, pedido?: Pedido): Promise<T> {
    try {
      return await pedir<T>(url, pedido)
    } catch (erro) {
      if (semSessao(erro) && usuario.value) {
        usuario.value = null
        erroAoVerificar.value = SESSAO_ENCERRADA
      }
      throw erro
    }
  }

  return { usuario, erroAoVerificar, verificar, entrar, sair, pedirLogado }
})
