<script setup lang="ts">
import { onMounted, ref } from 'vue'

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
    <h1 class="text-3xl font-bold text-teal-800">Controle financeiro</h1>
    <p class="mt-4 text-slate-600" role="status">{{ textos[situacao] }}</p>
  </main>
</template>
