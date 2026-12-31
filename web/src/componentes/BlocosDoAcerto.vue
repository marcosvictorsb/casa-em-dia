<script setup lang="ts">
import { blocosDoAcerto, formatarCentavos, type Pessoa } from '@financeiro/dominio'
import { computed } from 'vue'
import { nomeDe, seloDaDivisao, textoDoAbatimento } from '../lancamentos/textos'
import type { Membro, ResumoDoMes } from '../lancamentos/tipos'
import IconeMaterial from './IconeMaterial.vue'
import SeloPrevisto from './SeloPrevisto.vue'

const props = defineProps<{ resumo: ResumoDoMes; eu: Pessoa; membros: Membro[] }>()

// Sem nada a passar, o cálculo é mostrado como a outra pessoa passando ao dono
const quemPassa = computed<Pessoa>(() => props.resumo.acerto.de ?? 'outra')
const quemRecebe = computed<Pessoa>(() => (quemPassa.value === 'dono' ? 'outra' : 'dono'))

const blocos = computed(() => {
  const passa = nomeDe(props.membros, quemPassa.value)
  const recebe = nomeDe(props.membros, quemRecebe.value)
  const textos = {
    contasFixas: {
      titulo: `Parte de ${passa} nas contas fixas`,
      subtitulo: `Contas fixas pagas por ${recebe}`,
      devedor: passa,
    },
    outrosGastos: {
      titulo: `Parte de ${passa} nos outros gastos`,
      subtitulo: `Demais gastos pagos por ${recebe}`,
      devedor: passa,
    },
    abatimento: {
      titulo: `Parte de ${recebe} no que ${passa} pagou`,
      subtitulo: 'Abate do valor a passar',
      devedor: recebe,
    },
  }
  return blocosDoAcerto(props.resumo.acerto.itens, quemPassa.value).map((bloco) => ({
    ...bloco,
    ...textos[bloco.tipo],
    texto:
      bloco.tipo === 'abatimento'
        ? textoDoAbatimento(bloco.total)
        : formatarCentavos(bloco.total),
    ...(bloco.tipo === 'abatimento' &&
      bloco.total < 0 && { subtitulo: 'Estornos: somam ao valor a passar' }),
  }))
})
</script>

<template>
  <div class="flex flex-col gap-4">
    <details
      v-for="(bloco, i) in blocos"
      :key="bloco.tipo"
      :open="i === 0"
      class="group overflow-hidden rounded-2xl border border-borda bg-white"
    >
      <summary
        class="flex min-h-16 cursor-pointer list-none items-center gap-2 px-4 py-4 md:gap-4 md:px-6 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primaria"
      >
        <div class="min-w-0">
          <p class="text-sm font-semibold">{{ i + 1 }}. {{ bloco.titulo }}</p>
          <p class="text-[13px] text-texto-suave">
            {{ bloco.subtitulo }} · {{ bloco.itens.length }}
            {{ bloco.itens.length === 1 ? 'item' : 'itens' }}
          </p>
        </div>
        <span
          class="total ml-auto font-titulo text-base md:text-xl font-semibold whitespace-nowrap tabular-nums"
          :class="{ 'text-outra': bloco.tipo === 'abatimento' }"
        >
          {{ bloco.texto }}
        </span>
        <IconeMaterial nome="chevron_right" class="!size-5 shrink-0 transition-transform group-open:rotate-90" />
      </summary>
      <div class="border-t border-borda bg-fundo-suave px-4 py-4 md:px-6">
        <p v-if="!bloco.itens.length" class="text-sm text-texto-suave">Nenhum item neste bloco.</p>
        <table v-else class="w-full text-sm max-md:block" role="table">
          <thead
            class="border-b border-borda text-left text-xs text-texto-suave max-md:sr-only"
            role="rowgroup"
          >
            <tr role="row">
              <th role="columnheader" class="py-2 font-semibold">Item</th>
              <th role="columnheader" class="py-2 font-semibold">Divisão</th>
              <th role="columnheader" class="py-2 text-right font-semibold">Valor total</th>
              <th role="columnheader" class="py-2 text-right font-semibold">Parte de {{ bloco.devedor }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-borda max-md:block" role="rowgroup">
            <tr
              v-for="item in bloco.itens"
              :key="item.id"
              role="row"
              class="max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-baseline max-md:gap-x-3 max-md:gap-y-1 max-md:py-3"
            >
              <td role="cell" class="py-2 break-words max-md:col-start-1 max-md:row-start-1 max-md:p-0">
                {{ item.descricao }}
                <SeloPrevisto v-if="item.previsto" class="ml-2" />
              </td>
              <td
                role="cell"
                class="py-2 text-texto-suave max-md:col-start-1 max-md:row-start-2 max-md:p-0 max-md:text-[13px]"
              >
                {{ seloDaDivisao(item.divisao, eu, membros, resumo.percentualDono) }}
              </td>
              <td
                role="cell"
                class="py-2 text-right tabular-nums max-md:col-start-2 max-md:row-start-2 max-md:p-0 max-md:text-[13px] max-md:text-texto-suave max-md:before:content-['Total_']"
              >
                {{ formatarCentavos(item.valor) }}
              </td>
              <td
                role="cell"
                :data-rotulo="`Parte de ${bloco.devedor}: `"
                class="py-2 text-right font-semibold tabular-nums max-md:col-span-2 max-md:row-start-3 max-md:p-0 max-md:before:content-[attr(data-rotulo)]"
              >
                {{ formatarCentavos(item.parte) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </details>
  </div>
</template>
