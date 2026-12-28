import { createRouter, createWebHistory, type RouterHistory } from 'vue-router'
import PaginaContasFixas from './paginas/PaginaContasFixas.vue'
import PaginaEntrar from './paginas/PaginaEntrar.vue'
import PaginaLancamentos from './paginas/PaginaLancamentos.vue'
import { useSessao } from './stores/sessao'

export function criarRouter(historico: RouterHistory) {
  const router = createRouter({
    history: historico,
    routes: [
      { path: '/', component: PaginaLancamentos },
      { path: '/contas-fixas', component: PaginaContasFixas },
      { path: '/entrar', component: PaginaEntrar, meta: { publica: true } },
      { path: '/:resto(.*)*', redirect: '/' },
    ],
  })

  // A proteção dos dados é da API. A guarda só decide qual tela mostrar.
  router.beforeEach(async (destino) => {
    const sessao = useSessao()
    await sessao.verificar()
    if (destino.meta.publica) return sessao.usuario ? '/' : true
    return sessao.usuario ? true : '/entrar'
  })

  return router
}

export const router = criarRouter(createWebHistory())
