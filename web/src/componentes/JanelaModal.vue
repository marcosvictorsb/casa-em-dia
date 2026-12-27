<script setup lang="ts">
import { onMounted, ref, useId } from 'vue'

const props = defineProps<{ titulo: string; ocupada?: boolean }>()
const emit = defineEmits<{ fechar: [] }>()

const janela = ref<HTMLDialogElement>()
const idDoTitulo = useId()

// showModal prende o foco na janela e o devolve ao botão que a abriu
onMounted(() => janela.value?.showModal())

function fechar() {
  if (!props.ocupada) emit('fechar')
}
</script>

<template>
  <dialog
    ref="janela"
    :aria-labelledby="idDoTitulo"
    class="m-auto max-h-[92vh] w-[min(42rem,92vw)] overflow-y-auto rounded-2xl border border-borda bg-white p-8 text-texto backdrop:bg-texto/40"
    @cancel.prevent="fechar"
    @close="emit('fechar')"
  >
    <header class="mb-6 flex items-center justify-between gap-4">
      <h2 :id="idDoTitulo" class="text-xl font-semibold">{{ titulo }}</h2>
      <button
        type="button"
        class="size-11 cursor-pointer rounded-xl text-xl hover:bg-fundo-suave disabled:opacity-50"
        aria-label="Fechar"
        :disabled="ocupada"
        @click="fechar"
      >
        ×
      </button>
    </header>
    <slot />
  </dialog>
</template>
