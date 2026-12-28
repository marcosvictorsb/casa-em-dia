<script setup lang="ts">
import { formatarCentavos, type Pessoa } from '@financeiro/dominio'
import { dataCurta, ehPrivado, FORMAS, minhaParte, nomeDe, seloDaDivisao } from '../lancamentos/textos'
import type { Lancamento, Membro } from '../lancamentos/tipos'

defineProps<{
  lancamentos: Lancamento[]
  eu: Pessoa
  membros: Membro[]
  percentualDono: number
}>()
defineEmits<{ editar: [Lancamento]; excluir: [Lancamento] }>()

const acao = 'min-h-11 cursor-pointer rounded-xl px-3 text-sm font-semibold hover:bg-fundo-suave'
</script>

<template>
  <div class="overflow-x-auto rounded-2xl border border-borda bg-white px-6 py-2">
    <table class="w-full text-left text-sm">
      <thead class="text-xs text-texto-suave">
        <tr class="border-b border-borda">
          <th scope="col" class="py-3 pr-4">Data</th>
          <th scope="col" class="py-3 pr-4">Descrição</th>
          <th scope="col" class="py-3 pr-4">Categoria</th>
          <th scope="col" class="py-3 pr-4">Forma de pagamento</th>
          <th scope="col" class="py-3 pr-4 text-right">Valor total</th>
          <th scope="col" class="py-3 pr-4">Divisão</th>
          <th scope="col" class="py-3 pr-4 text-right">Minha parte</th>
          <th scope="col" class="py-3 text-right">Ações</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-borda">
        <tr v-for="item in lancamentos" :key="item.id">
          <td class="py-3 pr-4 whitespace-nowrap tabular-nums">{{ dataCurta(item.data) }}</td>
          <td class="py-3 pr-4">
            <span class="block font-semibold break-words">{{ item.descricao }}</span>
            <span
              v-if="item.contaFixa"
              class="selo-fixa mr-2 rounded-lg border border-borda bg-fundo-suave px-2 text-xs font-semibold"
            >
              Fixa
            </span>
            <span class="text-[13px] text-texto-suave">
              <template v-if="ehPrivado(item, eu, percentualDono)">
                <span aria-hidden="true">🔒</span> Privado, só você vê
              </template>
              <template v-else>Pago por {{ nomeDe(membros, item.pagoPor) }}</template>
            </span>
          </td>
          <td class="py-3 pr-4">{{ item.categoria }}</td>
          <td class="py-3 pr-4">{{ FORMAS[item.formaPagamento] }}</td>
          <td class="py-3 pr-4 text-right font-semibold whitespace-nowrap tabular-nums">
            {{ formatarCentavos(item.valor) }}
          </td>
          <td class="py-3 pr-4">
            <span
              class="selo rounded-lg bg-primaria-suave px-2 py-1 text-xs font-semibold whitespace-nowrap"
            >
              {{ seloDaDivisao(item.divisao, eu, membros, percentualDono) }}
            </span>
          </td>
          <td class="minha-parte py-3 pr-4 text-right whitespace-nowrap tabular-nums">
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
                @click="$emit('editar', item)"
              >
                Editar
              </button>
              <button
                type="button"
                :class="[acao, 'text-erro']"
                :aria-label="`Excluir ${item.descricao}`"
                @click="$emit('excluir', item)"
              >
                Excluir
              </button>
            </template>
            <span v-else class="text-[13px] text-texto-suave">Só quem pagou altera</span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
