<script setup lang="ts">
defineProps<{ rotulo: string }>()
const texto = defineModel<string>({ required: true })
</script>

<template>
  <label
    class="flex flex-col gap-1 rounded-2xl border border-borda bg-fundo-suave px-4 py-4 md:px-6 focus-within:border-primaria focus-within:outline-2 focus-within:outline-primaria"
  >
    <span class="text-xs font-semibold text-texto-suave">{{ rotulo }}</span>
    <span class="flex items-baseline gap-2">
      <span class="font-titulo text-2xl font-bold text-texto-suave">R$</span>
      <input
        id="valor"
        v-model="texto"
        inputmode="decimal"
        autocomplete="off"
        placeholder="0,00"
        autofocus
        class="w-full min-w-0 bg-transparent font-titulo text-4xl font-bold tabular-nums outline-none"
      />
    </span>
  </label>
</template>
