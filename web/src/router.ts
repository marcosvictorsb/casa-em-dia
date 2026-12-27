import { createRouter, createWebHistory } from 'vue-router'
import PaginaInicial from './paginas/PaginaInicial.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: PaginaInicial }],
})
