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
    class="m-auto max-h-[92vh] w-[min(42rem,92vw)] overflow-y-auto rounded-2xl border border-borda bg-white p-8 text-texto backdrop:bg-texto/40 max-md:m-0 max-md:h-dvh max-md:max-h-dvh max-md:w-full max-md:max-w-full max-md:flex-col max-md:rounded-none max-md:border-0 max-md:px-4 max-md:py-0 max-md:open:flex"
    @cancel.prevent="fechar"
    @close="emit('fechar')"
  >
    <header
      class="mb-6 flex items-center justify-between gap-4 max-md:sticky max-md:top-0 max-md:z-10 max-md:-mx-4 max-md:mb-4 max-md:shrink-0 max-md:border-b max-md:border-borda max-md:bg-white max-md:px-4 max-md:pt-[max(0.75rem,env(safe-area-inset-top))] max-md:pb-3"
    >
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
    <!-- No telefone a janela ocupa a tela: o conteúdo estica e as ações vão para o pé -->
    <div class="max-md:flex max-md:flex-1 max-md:flex-col max-md:[&>form]:flex-1">
      <slot />
    </div>
  </dialog>
</template>
