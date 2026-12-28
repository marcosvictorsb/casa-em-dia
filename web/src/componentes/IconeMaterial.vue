<script setup lang="ts">
import { ICONES, type NomeDoIcone } from './icones'

defineProps<{ nome: NomeDoIcone }>()
</script>

<template>
  <!-- Decorativo: o texto ao lado, ou o aria-label do botão, é que informa -->
  <svg class="size-4 shrink-0" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
    <path :d="ICONES[nome]" />
  </svg>
</template>
