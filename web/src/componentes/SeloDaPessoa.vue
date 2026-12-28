<script setup lang="ts">
import type { Pessoa } from '@financeiro/dominio'
import { CORES_DA_PESSOA } from './aparencia'
import IconeMaterial from './IconeMaterial.vue'

defineProps<{ pessoa: Pessoa }>()
</script>

<template>
  <span
    class="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap"
    :class="CORES_DA_PESSOA[pessoa]"
  >
    <IconeMaterial nome="person" class="!size-3.5" />
    <slot />
  </span>
</template>
