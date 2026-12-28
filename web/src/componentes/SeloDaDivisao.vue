<script setup lang="ts">
import type { Divisao, Pessoa } from '@financeiro/dominio'
import { computed } from 'vue'
import { seloDaDivisao, tipoSoDe } from '../lancamentos/textos'
import type { Membro } from '../lancamentos/tipos'
import { CORES_DA_PESSOA, ICONES_DA_DIVISAO } from './aparencia'
import IconeMaterial from './IconeMaterial.vue'

const props = defineProps<{
  divisao: Divisao
  eu: Pessoa
  membros: Membro[]
  percentualDono: number
}>()

const cor = computed(() => {
  switch (props.divisao.tipo) {
    case 'soDono':
      return CORES_DA_PESSOA.dono
    case 'soOutra':
      return CORES_DA_PESSOA.outra
    case 'meio':
      return 'bg-fundo-medio'
    default:
      return 'bg-primaria-suave text-primaria-texto'
  }
})
</script>

<template>
  <span
    class="selo inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap tabular-nums"
    :class="cor"
  >
    <IconeMaterial
      :nome="divisao.tipo === tipoSoDe(eu) ? 'lock' : ICONES_DA_DIVISAO[divisao.tipo]"
      class="!size-3.5"
    />
    {{ seloDaDivisao(divisao, eu, membros, percentualDono) }}
  </span>
</template>
