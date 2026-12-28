<script setup lang="ts">
import type { Divisao, Pessoa } from '@financeiro/dominio'
import { computed } from 'vue'
import { FORMAS, nomeDe, outraPessoa, rotuloDoPercentual, tipoSoDe } from '../lancamentos/textos'
import type { FormaPagamento, Membro, Opcoes } from '../lancamentos/tipos'
import { campo, opcao, rotulo } from './botoes'

const props = defineProps<{
  tituloDoPagador: string
  eu: Pessoa
  membros: Membro[]
  opcoes: Opcoes
  percentual: number | null
  previa: { texto?: string; erro?: string }
}>()

const pagoPor = defineModel<Pessoa>('pagoPor', { required: true })
const formaPagamento = defineModel<FormaPagamento>('formaPagamento', { required: true })
const tipo = defineModel<Divisao['tipo']>('tipo', { required: true })
const parteDono = defineModel<string>('parteDono', { required: true })
const parteOutra = defineModel<string>('parteOutra', { required: true })

const opcoesDeDivisao = computed(() => [
  {
    tipo: 'proporcional' as const,
    rotulo:
      props.percentual === null
        ? 'Proporcional'
        : `Proporcional (${rotuloDoPercentual(props.percentual)})`,
  },
  { tipo: 'meio' as const, rotulo: '50/50' },
  { tipo: tipoSoDe(props.eu), rotulo: 'Só meu' },
  {
    tipo: tipoSoDe(outraPessoa(props.eu)),
    rotulo: `Só de ${nomeDe(props.membros, outraPessoa(props.eu))}`,
  },
  { tipo: 'personalizado' as const, rotulo: 'Personalizado' },
])
</script>

<template>
  <fieldset>
    <legend class="mb-1 text-sm font-semibold">{{ tituloDoPagador }}</legend>
    <div class="flex gap-2">
      <label v-for="membro in membros" :key="membro.pessoa" :class="opcao">
        <input v-model="pagoPor" type="radio" name="pagoPor" :value="membro.pessoa" />
        {{ membro.nome }}
      </label>
    </div>
    <p v-if="pagoPor !== eu" class="mt-1 text-[13px] text-texto-suave">
      Depois de salvar, só {{ nomeDe(membros, pagoPor) }} poderá editar{{ ' ' }}
      <slot name="acoes">ou excluir</slot>.
    </p>
  </fieldset>

  <fieldset>
    <legend class="mb-1 text-sm font-semibold">Forma de pagamento</legend>
    <div class="flex flex-wrap gap-2">
      <label v-for="forma in opcoes.formasPagamento" :key="forma" :class="opcao">
        <input v-model="formaPagamento" type="radio" name="forma" :value="forma" />
        {{ FORMAS[forma] }}
      </label>
    </div>
  </fieldset>

  <fieldset class="flex flex-col gap-2">
    <legend class="mb-1 text-sm font-semibold">Como dividir</legend>
    <div class="flex flex-wrap gap-2">
      <label v-for="item in opcoesDeDivisao" :key="item.tipo" :class="opcao">
        <input v-model="tipo" type="radio" name="divisao" :value="item.tipo" />
        {{ item.rotulo }}
      </label>
    </div>
    <div v-if="tipo === 'personalizado'" class="grid grid-cols-2 gap-3">
      <label :class="rotulo">
        Parte de {{ nomeDe(membros, 'dono') }} (R$)
        <input id="parte-dono" v-model="parteDono" inputmode="decimal" :class="campo" />
      </label>
      <label :class="rotulo">
        Parte de {{ nomeDe(membros, 'outra') }} (R$)
        <input id="parte-outra" v-model="parteOutra" inputmode="decimal" :class="campo" />
      </label>
    </div>
    <p
      class="previa rounded-xl bg-primaria-suave px-4 py-3 text-sm font-semibold"
      aria-live="polite"
    >
      Prévia: {{ previa.erro ?? previa.texto }}
    </p>
  </fieldset>
</template>
