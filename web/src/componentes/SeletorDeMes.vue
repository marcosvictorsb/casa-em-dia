<script setup lang="ts">
import { mesVizinho, nomeDoMes } from '../lancamentos/textos'

const mes = defineModel<string>({ required: true })
const botao = 'size-11 cursor-pointer rounded-xl text-lg hover:bg-white'
</script>

<template>
  <div class="flex items-center gap-1 rounded-xl border border-borda bg-fundo-suave">
    <button
      type="button"
      :class="botao"
      aria-label="Mês anterior"
      @click="mes = mesVizinho(mes, -1)"
    >
      ‹
    </button>
    <span class="min-w-44 text-center text-sm font-semibold" aria-live="polite">
      {{ nomeDoMes(mes) }}
    </span>
    <button type="button" :class="botao" aria-label="Próximo mês" @click="mes = mesVizinho(mes, 1)">
      ›
    </button>
  </div>
</template>
