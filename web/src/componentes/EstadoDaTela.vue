<script setup lang="ts">
import { botaoSecundario } from './botoes'

defineProps<{ erro: string; carregando: string }>()
defineEmits<{ tentar: [] }>()
</script>

<!-- Erro ou carregamento, enquanto a tela não tem o que mostrar -->
<template>
  <section v-if="erro" class="rounded-2xl bg-erro-suave p-6 text-erro">
    <p class="mb-3 text-sm" role="alert">{{ erro }}</p>
    <button type="button" :class="[botaoSecundario, 'tentar']" @click="$emit('tentar')">
      Tentar novamente
    </button>
  </section>
  <p v-else class="p-10 text-center text-texto-suave" role="status">{{ carregando }}</p>
</template>
