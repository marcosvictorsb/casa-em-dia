<script setup lang="ts">
import { formatarCentavos } from '@financeiro/dominio'
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import type { ContaDoMes, ItemEmRevisao } from '../lancamentos/tipos'
import { campo } from './botoes'

const props = defineProps<{
  item: ItemEmRevisao
  contas: ContaDoMes[]
  /** Contas já escolhidas em outros itens. */
  emUso: Set<number>
  desabilitado: boolean
}>()
const emit = defineEmits<{ escolher: [contaFixaId: number | null] }>()

const conta = (id: number | null) => props.contas.find((c) => c.id === id)
const sugerida = computed(() => conta(props.item.contaFixaSugerida))
const escolhida = computed(() => conta(props.item.contaFixaId))

// Sem sugestão, a lista só aparece a pedido
const aberto = ref(false)
const mostrarLista = computed(() => !!sugerida.value || !!escolhida.value || aberto.value)
const haLivre = computed(() => props.contas.some((c) => !props.emUso.has(c.id)))

const lista = useTemplateRef<HTMLSelectElement>('lista')
async function abrir() {
  aberto.value = true
  await nextTick()
  lista.value?.focus()
}

const escolher = (evento: Event) => {
  const { value } = evento.target as HTMLSelectElement
  emit('escolher', value ? Number(value) : null)
}
</script>

<template>
  <div v-if="mostrarLista" class="vinculo flex flex-col items-end gap-1 text-xs max-lg:items-stretch">
    <label class="flex w-full max-w-80 flex-col gap-1 text-left max-lg:max-w-none">
      <span v-if="sugerida" class="pergunta font-semibold text-texto">
        É a conta fixa {{ sugerida.descricao }}?
      </span>
      <span v-else class="pergunta font-semibold text-texto">Qual conta fixa é este item?</span>
      <select
        ref="lista"
        :class="campo"
        :value="item.contaFixaId ?? ''"
        :aria-label="`Conta fixa de ${item.descricao}`"
        :disabled="desabilitado"
        @change="escolher"
      >
        <option v-for="c in contas" :key="c.id" :value="c.id" :disabled="emUso.has(c.id)">
          {{ c.id === item.contaFixaSugerida ? 'Sim, é' : 'É' }} {{ c.descricao
          }}{{ emUso.has(c.id) ? ' (já escolhida)' : '' }}
        </option>
        <option value="">Não, é um gasto à parte</option>
      </select>
    </label>
    <p v-if="escolhida" class="da-conta text-texto-suave" role="status">
      <strong class="text-texto">Divisão e categoria da conta fixa.</strong>
      <span class="block tabular-nums">
        Valor da conta: {{ formatarCentavos(escolhida.valor) }} · na fatura:
        {{ formatarCentavos(item.valor) }}
      </span>
    </p>
  </div>
  <button
    v-else-if="haLivre"
    type="button"
    class="abrir-vinculo min-h-11 cursor-pointer text-xs font-semibold text-texto-suave underline lg:min-h-8"
    :aria-label="`${item.descricao} é uma conta fixa?`"
    :disabled="desabilitado"
    @click="abrir"
  >
    É uma conta fixa?
  </button>
</template>
