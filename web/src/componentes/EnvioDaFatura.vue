<script setup lang="ts">
import type { Pessoa } from '@financeiro/dominio'
import { computed, ref } from 'vue'
import { mesVizinho, nomeDe, outraPessoa, tituloDoMes } from '../lancamentos/textos'
import type { Membro } from '../lancamentos/tipos'
import { botaoPrincipal, botaoSecundario } from './botoes'
import IconeMaterial from './IconeMaterial.vue'

defineProps<{ eu: Pessoa; membros: Membro[]; enviando: boolean }>()
defineEmits<{ continuar: []; cancelar: [] }>()

const mes = defineModel<string>('mes', { required: true })
const arquivo = defineModel<File | null>('arquivo', { required: true })
const erro = defineModel<string>('erro', { required: true })

/** O escolhido fica no meio: clicar em um vizinho anda pelos meses. */
const meses = computed(() => [mesVizinho(mes.value, -1), mes.value, mesVizinho(mes.value, 1)])

const arrastando = ref(false)

function escolher(novo: File | undefined) {
  if (!novo) return
  arquivo.value = novo
  erro.value = ''
}

function soltar(evento: DragEvent) {
  arrastando.value = false
  escolher(evento.dataTransfer?.files[0])
}

function selecionado(evento: Event) {
  escolher((evento.target as HTMLInputElement).files?.[0])
}
</script>

<template>
  <div class="p-4 md:p-8">
    <form
      class="mx-auto flex max-w-2xl flex-col gap-6 rounded-2xl border border-borda bg-white p-4 md:gap-8 md:p-8"
      novalidate
      @submit.prevent="$emit('continuar')"
    >
      <div>
        <h2 class="font-semibold max-md:text-xl md:text-[26px]">Envie o arquivo CSV da fatura</h2>
        <p class="mt-1 text-sm text-texto-suave">
          Os itens começam como "Só meu", portanto privados, a não ser quando a mesma loja já foi
          marcada de outra forma. Revise tudo antes de dividir com
          {{ nomeDe(membros, outraPessoa(eu)) }}.
        </p>
      </div>

      <fieldset :disabled="enviando">
        <legend class="mb-2 text-sm font-semibold">Mês da fatura</legend>
        <div class="grid grid-cols-3 gap-2">
          <button
            v-for="opcao in meses"
            :key="opcao"
            type="button"
            class="mes-da-fatura min-h-11 cursor-pointer rounded-xl border text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaria"
            :class="
              opcao === mes
                ? 'border-primaria bg-primaria-suave text-primaria-texto'
                : 'border-borda bg-fundo-suave text-texto-suave'
            "
            :aria-pressed="opcao === mes"
            @click="mes = opcao"
          >
            {{ tituloDoMes(opcao) }}
          </button>
        </div>
      </fieldset>

      <div>
        <p class="mb-2 text-sm font-semibold">Arquivo CSV do Banco Inter</p>
        <label
          class="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-4 md:p-8 text-center has-focus-visible:outline-2 has-focus-visible:outline-primaria"
          :class="arrastando ? 'border-primaria bg-primaria-suave' : 'border-borda bg-fundo-suave'"
          @dragover.prevent="arrastando = !enviando"
          @dragleave="arrastando = false"
          @drop.prevent="!enviando && soltar($event)"
        >
          <IconeMaterial nome="upload_file" class="!size-8 text-primaria" />
          <span
            class="arquivo-escolhido text-sm font-semibold break-all max-md:flex max-md:min-h-11 max-md:w-full max-md:items-center max-md:justify-center max-md:rounded-xl max-md:border max-md:border-primaria max-md:bg-white max-md:px-3 max-md:py-2 max-md:text-primaria"
          >
            {{ arquivo ? `${arquivo.name} selecionado` : 'Escolher arquivo' }}
          </span>
          <span class="text-[13px] text-texto-suave max-md:hidden">
            {{ arquivo ? 'Clique para trocar ou arraste outro' : 'Clique ou arraste o' }}
            arquivo .csv exportado do app do banco
          </span>
          <!-- No telefone não há como arrastar -->
          <span class="text-[13px] text-texto-suave md:hidden">
            {{ arquivo ? 'Toque para trocar o' : 'Toque para escolher o' }}
            arquivo .csv exportado do app do banco
          </span>
          <input
            type="file"
            accept=".csv,text/csv"
            class="sr-only"
            :disabled="enviando"
            @change="selecionado"
          />
        </label>
      </div>

      <p v-if="erro" class="rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro" role="alert">
        {{ erro }}
      </p>

      <div class="flex justify-between gap-3 border-t border-borda pt-4 max-md:flex-col-reverse">
        <button
          type="button"
          :class="botaoSecundario"
          :disabled="enviando"
          @click="$emit('cancelar')"
        >
          Cancelar
        </button>
        <button type="submit" :class="botaoPrincipal" :disabled="!arquivo || enviando">
          {{ enviando ? 'Lendo a fatura...' : 'Continuar para revisão' }}
          <IconeMaterial nome="arrow_forward" />
        </button>
      </div>
    </form>
  </div>
</template>
