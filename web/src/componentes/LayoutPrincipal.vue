<script setup lang="ts">
import { ref } from 'vue'
import { useSessao } from '../stores/sessao'
import { botaoSecundario } from './botoes'

const sessao = useSessao()
const saindo = ref(false)
const erroAoSair = ref('')

async function sair() {
  saindo.value = true
  erroAoSair.value = ''
  try {
    await sessao.sair()
  } catch (falha) {
    erroAoSair.value = (falha as Error).message
  } finally {
    saindo.value = false
  }
}
</script>

<template>
  <div class="flex min-h-screen">
    <aside
      class="sticky top-0 flex h-screen w-60 shrink-0 flex-col gap-8 border-r border-borda bg-white p-6"
    >
      <p class="font-bold text-primaria">Controle financeiro</p>
      <nav aria-label="Menu principal">
        <RouterLink
          to="/"
          class="flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold hover:bg-fundo-suave"
          exact-active-class="bg-primaria-suave text-primaria"
        >
          Lançamentos
        </RouterLink>
        <RouterLink
          to="/contas-fixas"
          class="flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold hover:bg-fundo-suave"
          exact-active-class="bg-primaria-suave text-primaria"
        >
          Contas fixas
        </RouterLink>
      </nav>
      <div v-if="sessao.usuario" class="mt-auto flex flex-col gap-3 border-t border-borda pt-4">
        <p class="font-semibold break-words">{{ sessao.usuario.nome }}</p>
        <p v-if="erroAoSair" class="rounded-xl bg-erro-suave p-3 text-sm text-erro" role="alert">
          {{ erroAoSair }}
        </p>
        <button type="button" :class="botaoSecundario" :disabled="saindo" @click="sair">
          {{ saindo ? 'Saindo...' : 'Sair' }}
        </button>
      </div>
    </aside>
    <main class="min-w-0 flex-1 p-8">
      <slot />
    </main>
  </div>
</template>
