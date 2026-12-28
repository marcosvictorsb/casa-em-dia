<script setup lang="ts">
defineProps<{ titulo: string }>()
</script>

<template>
  <header class="flex min-h-20 flex-wrap items-center gap-6 border-b border-borda bg-white px-8 py-3">
    <h1 class="text-[26px] font-bold tracking-tight">{{ titulo }}</h1>
    <slot />
    <div class="ml-auto">
      <slot name="acao" />
    </div>
  </header>
</template>
