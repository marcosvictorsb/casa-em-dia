import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'
import { createMemoryHistory } from 'vue-router'
import App from '../App.vue'
import { criarRouter } from '../router'

export const usuario = { nome: 'Rafa', email: 'rafa@exemplo.com', pessoa: 'dono' }

export const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status })

type Rotas = Record<string, () => Response | Promise<Response>>

/** API falsa, por "MÉTODO /caminho". Rota não prevista se comporta como sem rede. */
export function simularApi(rotas: Rotas) {
  const chamadas = vi.fn(async (url: string, opcoes?: RequestInit) => {
    const rota = rotas[`${opcoes?.method ?? 'GET'} ${url}`]
    if (!rota) throw new Error('sem rede')
    return rota()
  })
  vi.stubGlobal('fetch', chamadas)
  return chamadas
}

export async function abrir(caminho: string) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const historico = createMemoryHistory()
  // A navegação inicial, feita ao montar, parte daqui. Sem isso, iria sempre para "/"
  historico.replace(caminho)
  const router = criarRouter(historico)
  router.push(caminho)
  const tela = mount(App, { global: { plugins: [pinia, router] } })
  await router.isReady()
  await flushPromises()
  return { tela, router }
}
