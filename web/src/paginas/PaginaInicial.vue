<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSessao } from '../stores/sessao'

const sessao = useSessao()
const router = useRouter()
const saindo = ref(false)
const erroAoSair = ref('')

async function sair() {
  saindo.value = true
  erroAoSair.value = ''
  try {
    await sessao.sair()
    await router.replace('/entrar')
  } catch (falha) {
    erroAoSair.value = (falha as Error).message
  } finally {
    saindo.value = false
  }
}

const situacao = ref<'carregando' | 'ok' | 'erro'>('carregando')
const textos = {
  carregando: 'Verificando a API...',
  ok: 'API conectada',
  erro: 'Não foi possível conectar à API',
}

onMounted(async () => {
  try {
    const resposta = await fetch('/api/health')
    const corpo = await resposta.json()
    situacao.value = resposta.ok && corpo.status === 'ok' ? 'ok' : 'erro'
  } catch {
    situacao.value = 'erro'
  }
})
</script>

<template>
  <main class="mx-auto max-w-3xl p-10">
    <header class="flex flex-wrap items-center justify-between gap-4">
      <h1 class="text-3xl font-bold text-primaria">Controle financeiro</h1>
      <div v-if="sessao.usuario" class="flex items-center gap-4">
        <span class="font-semibold">{{ sessao.usuario.nome }}</span>
        <button
          type="button"
          class="min-h-11 cursor-pointer rounded-xl border border-borda bg-white px-4 text-sm font-semibold hover:bg-fundo-suave disabled:cursor-wait disabled:opacity-70"
          :disabled="saindo"
          @click="sair"
        >
          {{ saindo ? 'Saindo...' : 'Sair' }}
        </button>
      </div>
    </header>
    <p
      v-if="erroAoSair"
      class="mt-4 rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro"
      role="alert"
    >
      {{ erroAoSair }}
    </p>
    <p class="mt-4 text-texto-suave" role="status">{{ textos[situacao] }}</p>
  </main>
</template>
