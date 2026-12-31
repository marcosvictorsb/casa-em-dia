<script setup lang="ts">
import { mesVizinho, tituloDoMes } from '../lancamentos/textos'
import IconeMaterial from './IconeMaterial.vue'

const mes = defineModel<string>({ required: true })
const botao = 'flex size-11 cursor-pointer items-center justify-center rounded-xl hover:bg-white'
</script>

<template>
  <div class="flex items-center gap-1 rounded-xl border border-borda bg-fundo-suave max-md:w-full max-md:justify-between">
    <button
      type="button"
      :class="botao"
      aria-label="Mês anterior"
      @click="mes = mesVizinho(mes, -1)"
    >
      <IconeMaterial nome="chevron_left" class="!size-5" />
    </button>
    <span class="min-w-36 text-center text-sm font-semibold" aria-live="polite">
      {{ tituloDoMes(mes) }}
    </span>
    <button type="button" :class="botao" aria-label="Próximo mês" @click="mes = mesVizinho(mes, 1)">
      <IconeMaterial nome="chevron_right" class="!size-5" />
    </button>
  </div>
</template>
