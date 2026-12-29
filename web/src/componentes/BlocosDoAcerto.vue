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
        class="flex min-h-16 cursor-pointer list-none items-center gap-4 px-6 py-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primaria"
      >
        <div>
          <p class="text-sm font-semibold">{{ i + 1 }}. {{ bloco.titulo }}</p>
          <p class="text-[13px] text-texto-suave">
            {{ bloco.subtitulo }} · {{ bloco.itens.length }}
            {{ bloco.itens.length === 1 ? 'item' : 'itens' }}
          </p>
        </div>
        <span
          class="total ml-auto font-titulo text-xl font-semibold whitespace-nowrap tabular-nums"
          :class="{ 'text-outra': bloco.tipo === 'abatimento' }"
        >
          {{ bloco.texto }}
        </span>
        <IconeMaterial nome="chevron_right" class="!size-5 transition-transform group-open:rotate-90" />
      </summary>
      <div class="border-t border-borda bg-fundo-suave px-6 py-4">
        <p v-if="!bloco.itens.length" class="text-sm text-texto-suave">Nenhum item neste bloco.</p>
        <table v-else class="w-full text-sm">
          <thead class="border-b border-borda text-left text-xs text-texto-suave">
            <tr>
              <th class="py-2 font-semibold">Item</th>
              <th class="py-2 font-semibold">Divisão</th>
              <th class="py-2 text-right font-semibold">Valor total</th>
              <th class="py-2 text-right font-semibold">Parte de {{ bloco.devedor }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-borda">
            <tr v-for="item in bloco.itens" :key="item.id">
              <td class="py-2 break-words">
                {{ item.descricao }}
                <SeloPrevisto v-if="item.previsto" class="ml-2" />
              </td>
              <td class="py-2 text-texto-suave">
                {{ seloDaDivisao(item.divisao, eu, membros, resumo.percentualDono) }}
              </td>
              <td class="py-2 text-right tabular-nums">{{ formatarCentavos(item.valor) }}</td>
              <td class="py-2 text-right font-semibold tabular-nums">
                {{ formatarCentavos(item.parte) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </details>
  </div>
</template>
