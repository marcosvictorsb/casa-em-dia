<script setup lang="ts">
/** `solta`: no telefone, não fica presa ao topo ao rolar. */
defineProps<{ titulo: string; solta?: boolean }>()
</script>

<template>
  <header
    class="flex flex-wrap items-center gap-2 border-b border-borda bg-white px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:min-h-20 md:gap-6 md:px-8 md:py-3"
    :class="!solta && 'max-md:sticky max-md:top-0 max-md:z-20'"
  >
    <h1 class="font-bold tracking-tight max-md:text-xl md:text-[26px]">{{ titulo }}</h1>
    <slot />
    <div class="ml-auto max-md:contents">
      <slot name="acao" />
    </div>
  </header>
</template>
