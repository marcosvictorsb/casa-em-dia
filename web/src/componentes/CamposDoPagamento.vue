<script setup lang="ts">
import type { Divisao, Pessoa } from '@financeiro/dominio'
import { computed } from 'vue'
import { FORMAS, nomeDe, outraPessoa, rotuloDoPercentual, tipoSoDe } from '../lancamentos/textos'
import type { FormaPagamento, Membro, Opcoes } from '../lancamentos/tipos'
import { ICONES_DA_DIVISAO, ICONES_DAS_FORMAS } from './aparencia'
import { campo, pilula, pilulaMarcada, rotulo } from './botoes'
import IconeMaterial from './IconeMaterial.vue'

const props = defineProps<{
  tituloDoPagador: string
  eu: Pessoa
  membros: Membro[]
  opcoes: Opcoes
  percentual: number | null
  previa: { texto?: string; erro?: string }
  /** Quem paga só é mostrado, sem poder trocar. */
  pagadorFixo?: boolean
}>()

const pagoPor = defineModel<Pessoa>('pagoPor', { required: true })
const formaPagamento = defineModel<FormaPagamento>('formaPagamento', { required: true })
const tipo = defineModel<Divisao['tipo']>('tipo', { required: true })
const parteDono = defineModel<string>('parteDono', { required: true })
const parteOutra = defineModel<string>('parteOutra', { required: true })

const opcoesDeDivisao = computed<{ tipo: Divisao['tipo']; rotulo: string; icone?: 'lock' }[]>(() => [
  {
    tipo: 'proporcional',
    rotulo:
      props.percentual === null
        ? 'Proporcional'
        : `Proporcional (${rotuloDoPercentual(props.percentual)})`,
  },
  { tipo: 'meio', rotulo: '50/50' },
  { tipo: tipoSoDe(props.eu), rotulo: 'Só meu', icone: 'lock' },
  {
    tipo: tipoSoDe(outraPessoa(props.eu)),
    rotulo: `Só de ${nomeDe(props.membros, outraPessoa(props.eu))}`,
  },
  { tipo: 'personalizado', rotulo: 'Personalizado' },
])

const marcadaDaPessoa: Record<Pessoa, string> = {
  dono: 'has-checked:border-dono has-checked:bg-dono-suave has-checked:text-dono-texto',
  outra: 'has-checked:border-outra has-checked:bg-outra-suave has-checked:text-outra-texto',
}
const legenda = 'mb-1 text-xs font-semibold text-texto-suave'
</script>

<template>
  <div class="grid grid-cols-1 items-start gap-4 md:grid-cols-[2fr_3fr]">
    <fieldset>
      <legend :class="legenda">{{ tituloDoPagador }}</legend>
      <p v-if="pagadorFixo" class="pagador-fixo flex min-h-11 items-center gap-1.5 text-sm">
        <IconeMaterial nome="person" />
        <span class="font-semibold">{{ nomeDe(membros, pagoPor) }}</span>
        <span class="text-texto-suave">(o mesmo do lançamento)</span>
      </p>
      <div v-else class="flex gap-2">
        <label
          v-for="membro in membros"
          :key="membro.pessoa"
          :class="[pilula, marcadaDaPessoa[membro.pessoa], 'min-w-0 flex-1 !text-sm']"
        >
          <input
            v-model="pagoPor"
            type="radio"
            name="pagoPor"
            :value="membro.pessoa"
            class="sr-only"
          />
          <IconeMaterial :nome="pagoPor === membro.pessoa ? 'check' : 'person'" />
          {{ membro.nome }}
        </label>
      </div>
      <p v-if="pagoPor !== eu" class="mt-1 text-[13px] text-texto-suave">
        Depois de salvar, só {{ nomeDe(membros, pagoPor) }} poderá editar{{ ' ' }}
        <slot name="acoes">ou excluir</slot>.
      </p>
    </fieldset>

    <fieldset>
      <legend :class="legenda">Forma de pagamento</legend>
      <div class="flex flex-wrap gap-1">
        <label v-for="forma in opcoes.formasPagamento" :key="forma" :class="[pilula, pilulaMarcada]">
          <input
            v-model="formaPagamento"
            type="radio"
            name="forma"
            :value="forma"
            class="sr-only"
          />
          <IconeMaterial :nome="formaPagamento === forma ? 'check' : ICONES_DAS_FORMAS[forma]" />
          {{ FORMAS[forma] }}
        </label>
      </div>
    </fieldset>
  </div>

  <fieldset class="flex flex-col gap-2">
    <legend :class="legenda">Como dividir</legend>
    <div class="flex flex-wrap gap-2">
      <label
        v-for="item in opcoesDeDivisao"
        :key="item.tipo"
        :class="[pilula, pilulaMarcada, '!rounded-full !px-4']"
      >
        <input v-model="tipo" type="radio" name="divisao" :value="item.tipo" class="sr-only" />
        <IconeMaterial
          :nome="tipo === item.tipo ? 'check' : (item.icone ?? ICONES_DA_DIVISAO[item.tipo])"
        />
        {{ item.rotulo }}
      </label>
    </div>
    <div v-if="tipo === 'personalizado'" class="grid grid-cols-1 gap-3 md:grid-cols-2">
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
      class="previa flex items-center justify-between gap-4 max-md:flex-wrap max-md:gap-1 rounded-xl border border-borda bg-primaria-suave px-4 py-2 text-primaria-texto"
      aria-live="polite"
    >
      <span class="flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap">
        <IconeMaterial nome="calculate" />
        Prévia da divisão:
      </span>
      <span class="text-right text-sm font-semibold tabular-nums">
        {{ previa.erro ?? previa.texto }}
      </span>
    </p>
  </fieldset>
</template>
