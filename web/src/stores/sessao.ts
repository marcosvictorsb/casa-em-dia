import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface Usuario {
  nome: string
  email: string
  pessoa: 'dono' | 'outra'
}

const SEM_CONEXAO = 'Não foi possível conectar ao servidor. Tente novamente.'

async function chamar(url: string, opcoes?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, opcoes)
  } catch {
    throw new Error(SEM_CONEXAO)
  }
}

/** Erros 4xx trazem uma mensagem pensada para a pessoa; os demais, não. */
async function falha(resposta: Response): Promise<Error> {
  if (resposta.status >= 400 && resposta.status < 500) {
    const corpo = await resposta.json().catch(() => null)
    if (typeof corpo?.erro === 'string') return new Error(corpo.erro)
  }
  return new Error(SEM_CONEXAO)
}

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
      const resposta = await chamar('/api/eu')
      if (resposta.ok) usuario.value = await resposta.json()
      else if (resposta.status !== 401) throw await falha(resposta)
      verificada.value = true
    } catch {
      erroAoVerificar.value = SEM_CONEXAO
    }
  }

  async function entrar(email: string, senha: string) {
    const resposta = await chamar('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, senha }),
    })
    if (!resposta.ok) throw await falha(resposta)
    usuario.value = await resposta.json()
    verificada.value = true
    erroAoVerificar.value = ''
  }

  /** Só esquece o usuário se a API confirmar: o cookie não sai pela tela. */
  async function sair() {
    const resposta = await chamar('/api/logout', { method: 'POST' })
    if (!resposta.ok) throw await falha(resposta)
    usuario.value = null
  }

  return { usuario, erroAoVerificar, verificar, entrar, sair }
})
