<script setup lang="ts">
import { formatarCentavos, type Pessoa } from '@financeiro/dominio'
import { dataCurta, ehPrivado, FORMAS, minhaParte, nomeDe } from '../lancamentos/textos'
import type { Lancamento, Membro } from '../lancamentos/tipos'
import { iconeDaCategoria, ICONES_DAS_FORMAS } from './aparencia'
import IconeMaterial from './IconeMaterial.vue'
import SeloDaDivisao from './SeloDaDivisao.vue'
import SeloPrevisto from './SeloPrevisto.vue'

defineProps<{
  lancamentos: Lancamento[]
  eu: Pessoa
  membros: Membro[]
  percentualDono: number
}>()
defineEmits<{ editar: [Lancamento]; excluir: [Lancamento] }>()

const acao =
  'inline-flex size-10 cursor-pointer items-center justify-center rounded-xl hover:bg-fundo-suave focus-visible:outline-2 focus-visible:outline-primaria'
</script>

<template>
  <div class="overflow-x-auto rounded-2xl border border-borda bg-white px-6 py-3">
    <table class="w-full text-left text-sm">
      <thead class="text-xs text-texto-suave">
        <tr class="border-b border-borda">
          <th scope="col" class="py-3 pr-3">Data</th>
          <th scope="col" class="py-3 pr-3">Descrição</th>
          <th scope="col" class="py-3 pr-3">Categoria</th>
          <th scope="col" class="py-3 pr-3">Forma de pagamento</th>
          <th scope="col" class="py-3 pr-3 text-right">Valor total</th>
          <th scope="col" class="py-3 pr-3 text-right">Divisão</th>
          <th scope="col" class="py-3 pr-3 text-right">Minha parte</th>
          <th scope="col" class="py-3 text-right">Ações</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-borda">
        <tr v-for="item in lancamentos" :key="item.id" class="h-[4.7rem]">
          <td class="py-3 pr-3 text-[13px] whitespace-nowrap text-texto-suave tabular-nums">
            {{ dataCurta(item.data) }}
          </td>
          <td class="py-3 pr-3">
            <div class="flex flex-wrap items-center gap-x-2">
              <IconeMaterial v-if="ehPrivado(item, eu, percentualDono)" nome="lock" />
              <span class="font-semibold break-words">{{ item.descricao }}</span>
              <span
                v-if="item.contaFixa"
                class="selo-fixa rounded-md bg-fundo-medio px-2 text-xs font-semibold"
              >
                Fixa
              </span>
              <SeloPrevisto v-if="item.previsto" />
            </div>
            <span class="mt-0.5 block text-[13px] text-texto-suave">
              <template v-if="ehPrivado(item, eu, percentualDono)">Privado, só você vê</template>
              <template v-else>
                {{ item.previsto ? 'Quem paga:' : 'Pago por' }} {{ nomeDe(membros, item.pagoPor) }}
              </template>
            </span>
          </td>
          <td class="py-3 pr-3">
            <span class="flex items-center gap-1.5">
              <IconeMaterial :nome="iconeDaCategoria(item.categoria)" class="!size-5 text-primaria" />
              {{ item.categoria }}
            </span>
          </td>
          <td class="py-3 pr-3 text-[13px] text-texto-suave">
            <span class="flex items-center gap-1.5">
              <IconeMaterial :nome="ICONES_DAS_FORMAS[item.formaPagamento]" />
              {{ FORMAS[item.formaPagamento] }}
            </span>
          </td>
          <td class="py-3 pr-3 text-right font-semibold whitespace-nowrap tabular-nums">
            {{ formatarCentavos(item.valor) }}
          </td>
          <td class="py-3 pr-3 text-right">
            <SeloDaDivisao
              :divisao="item.divisao"
              :eu="eu"
              :membros="membros"
              :percentual-dono="percentualDono"
            />
          </td>
          <td class="minha-parte py-3 pr-3 text-right whitespace-nowrap tabular-nums">
            <span class="block font-semibold">
              {{ formatarCentavos(minhaParte(item, eu, percentualDono).valor) }}
            </span>
            <span class="text-[13px] text-texto-suave">
              {{ minhaParte(item, eu, percentualDono).percentual }}%
            </span>
          </td>
          <td class="py-3 text-right whitespace-nowrap">
            <template v-if="item.podeEditar">
              <button
                type="button"
                :class="[acao, 'text-primaria']"
                :aria-label="`Editar ${item.descricao}`"
                title="Editar"
                @click="$emit('editar', item)"
              >
                <IconeMaterial nome="edit" class="!size-5" />
              </button>
              <button
                type="button"
                :class="[acao, 'text-erro']"
                :aria-label="`Excluir ${item.descricao}`"
                title="Excluir"
                @click="$emit('excluir', item)"
              >
                <IconeMaterial nome="delete" class="!size-5" />
              </button>
            </template>
            <span v-else class="inline-block w-20 text-xs whitespace-normal text-texto-suave">
              {{ item.previsto ? 'Disponível quando o mês chegar' : 'Só quem pagou altera' }}
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
