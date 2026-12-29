import { defineStore } from 'pinia'
import { ref } from 'vue'
import { ErroDaApi, pedir, SEM_CONEXAO, type Pedido } from '../api'

export interface Usuario {
  nome: string
  email: string
  pessoa: 'dono' | 'outra'
}

const SESSAO_ENCERRADA = 'Sua sessão terminou. Entre novamente.'

/** Única recusa em que o motivo do 401 interessa a quem está na tela. */
const MUITAS_TENTATIVAS = 'Muitas tentativas. Entre novamente.'

const CONTA_MUDOU = 'Outra conta entrou neste navegador. Nada foi salvo.'

const semSessao = (erro: unknown) => erro instanceof ErroDaApi && erro.status === 401

/** O token fica no cookie httpOnly. Aqui só o que a API diz sobre quem entrou. */
export const useSessao = defineStore('sessao', () => {
  const usuario = ref<Usuario | null>(null)
  const verificada = ref(false)
  const erroAoVerificar = ref('')

  /** Sobe quando outra conta assume o cookie: as telas são recriadas, sem os dados. */
  const trocas = ref(0)
  const avisoDeTroca = ref('')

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
    avisoDeTroca.value = ''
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

  function encerrarSe401(erro: unknown) {
    if (semSessao(erro) && usuario.value) {
      usuario.value = null
      const { message } = erro as ErroDaApi
      erroAoVerificar.value = message === MUITAS_TENTATIVAS ? message : SESSAO_ENCERRADA
    }
  }

  /**
   * O cookie é do navegador, não da aba: outra aba pode ter entrado com outra
   * conta. Devolve falso se quem está na tela não é mais quem a API atende.
   */
  async function conferir(): Promise<boolean> {
    let atual: Usuario
    try {
      atual = await pedir<Usuario>('/api/eu')
    } catch (erro) {
      encerrarSe401(erro)
      throw erro
    }
    if (!usuario.value) return false
    if (atual.email === usuario.value.email) return true
    usuario.value = atual
    avisoDeTroca.value = `Outra conta entrou neste navegador. O que não estava salvo foi descartado, e agora você está como ${atual.nome}.`
    trocas.value++
    return false
  }

  /** Para rotas que exigem login: um 401 limpa a sessão. Antes de gravar, confere a conta. */
  async function pedirLogado<T = void>(url: string, pedido?: Pedido): Promise<T> {
    if (pedido?.metodo && !(await conferir())) throw new ErroDaApi(CONTA_MUDOU)
    try {
      return await pedir<T>(url, pedido)
    } catch (erro) {
      encerrarSe401(erro)
      throw erro
    }
  }

  return {
    usuario,
    erroAoVerificar,
    trocas,
    avisoDeTroca,
    verificar,
    conferir,
    entrar,
    sair,
    pedirLogado,
  }
})
