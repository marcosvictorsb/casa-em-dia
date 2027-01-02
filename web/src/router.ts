import { createRouter, createWebHistory, type RouterHistory } from 'vue-router'
import PaginaAcerto from './paginas/PaginaAcerto.vue'
import PaginaAcompanhamento from './paginas/PaginaAcompanhamento.vue'
import PaginaConfiguracoes from './paginas/PaginaConfiguracoes.vue'
import PaginaContasFixas from './paginas/PaginaContasFixas.vue'
import PaginaEntrar from './paginas/PaginaEntrar.vue'
import PaginaImportarFatura from './paginas/PaginaImportarFatura.vue'
import PaginaLancamentos from './paginas/PaginaLancamentos.vue'
import PaginaResumo from './paginas/PaginaResumo.vue'
import { useSessao } from './stores/sessao'

export function criarRouter(historico: RouterHistory) {
  const router = createRouter({
    history: historico,
    routes: [
      { path: '/', component: PaginaResumo },
      { path: '/lancamentos', component: PaginaLancamentos },
      { path: '/importar-fatura', component: PaginaImportarFatura },
      { path: '/acerto', component: PaginaAcerto },
      { path: '/acompanhamento', component: PaginaAcompanhamento },
      { path: '/configuracoes', component: PaginaConfiguracoes },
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
