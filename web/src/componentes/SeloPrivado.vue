<script setup lang="ts">
import IconeMaterial from './IconeMaterial.vue'
</script>

<template>
  <span
    class="inline-flex items-center gap-1 rounded-full bg-fundo-suave px-2 py-1 text-xs font-semibold whitespace-nowrap text-texto-suave"
  >
    <IconeMaterial nome="lock" class="!size-3.5" />
    <slot>Só você vê</slot>
  </span>
</template>
