<script setup lang="ts">
import { onMounted, ref, useId } from 'vue'
import IconeMaterial from './IconeMaterial.vue'
import type { NomeDoIcone } from './icones'

const props = defineProps<{
  titulo: string
  subtitulo?: string
  icone?: NomeDoIcone
  ocupada?: boolean
}>()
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
      <div class="flex items-center gap-2">
        <span
          v-if="icone"
          class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primaria-suave text-primaria"
        >
          <IconeMaterial :nome="icone" class="!size-6" />
        </span>
        <div>
          <h2 :id="idDoTitulo" class="text-xl font-semibold">{{ titulo }}</h2>
          <p v-if="subtitulo" class="text-[13px] text-texto-suave">{{ subtitulo }}</p>
        </div>
      </div>
      <button
        type="button"
        class="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl hover:bg-fundo-suave disabled:opacity-50"
        aria-label="Fechar"
        :disabled="ocupada"
        @click="fechar"
      >
        <IconeMaterial nome="close" class="!size-5" />
      </button>
    </header>
    <slot />
  </dialog>
</template>
