<script setup lang="ts">
import { formatarCentavos } from '@financeiro/dominio'
import { computed } from 'vue'

const props = defineProps<{
  rotulo: string
  /** Em centavos. Negativo (estorno, falta) cresce para a esquerda do zero */
  valor: number
  /** Extremos do gráfico inteiro, para as barras se compararem. Sempre incluem o zero */
  escala: { minimo: number; maximo: number }
  /** Classe de fundo da barra */
  cor: string
}>()

// Só geometria do desenho, em porcentagem: o valor escrito é o que veio da API
const barra = computed(() => {
  const { minimo, maximo } = props.escala
  const total = maximo - minimo || 1
  const zero = (-minimo / total) * 100
  const largura = (Math.abs(props.valor) / total) * 100
  return { zero, largura, esquerda: props.valor < 0 ? zero - largura : zero }
})
</script>

<template>
  <!-- Colunas de largura igual em todas as linhas: sem isso as barras não se comparam -->
  <div class="linha grid grid-cols-[6.5rem_minmax(0,1fr)_minmax(6.25rem,auto)] items-center gap-2 text-[13px]">
    <span class="break-words text-texto-suave">{{ rotulo }}</span>
    <span class="relative h-3 rounded-sm bg-fundo-suave" aria-hidden="true">
      <span
        v-if="valor !== 0"
        class="barra absolute inset-y-0 min-w-0.5 rounded-sm forced-colors:bg-[CanvasText]"
        :class="cor"
        :style="{ left: `${barra.esquerda}%`, width: `${barra.largura}%` }"
      />
      <!-- A linha do zero só aparece quando há valor negativo no gráfico -->
      <span
        v-if="escala.minimo < 0"
        class="zero absolute -inset-y-1 w-px bg-texto"
        :style="{ left: `${barra.zero}%` }"
      />
    </span>
    <span
      class="valor text-right font-semibold whitespace-nowrap tabular-nums"
      :class="valor < 0 && 'text-erro'"
    >
      {{ formatarCentavos(valor) }}
    </span>
  </div>
</template>
