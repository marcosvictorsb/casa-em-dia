<script setup lang="ts">
import { formatarCentavos, type Pessoa } from '@financeiro/dominio'
import {
  ehPrivado,
  FORMAS,
  minhaParte,
  nomeDe,
  nomeDoMes,
  seloDaDivisao,
} from '../lancamentos/textos'
import type { ContaFixa, Membro } from '../lancamentos/tipos'

defineProps<{
  contas: ContaFixa[]
  mesAtual: string
  eu: Pessoa
  membros: Membro[]
  percentualDono: number
  /** Id da conta sendo reativada, se houver. */
  reativando: number | null
}>()
defineEmits<{ editar: [ContaFixa]; desativar: [ContaFixa]; reativar: [ContaFixa] }>()

const acao =
  'min-h-11 cursor-pointer rounded-xl px-3 text-sm font-semibold hover:bg-fundo-suave disabled:cursor-wait disabled:opacity-60'
</script>

<template>
  <div class="overflow-x-auto rounded-2xl border border-borda bg-white px-6 py-2">
    <table class="w-full text-left text-sm">
      <thead class="text-xs text-texto-suave">
        <tr class="border-b border-borda">
          <th scope="col" class="py-3 pr-4">Conta</th>
          <th scope="col" class="py-3 pr-4">Vencimento</th>
          <th scope="col" class="py-3 pr-4">Quem paga</th>
          <th scope="col" class="py-3 pr-4 text-right">Valor por mês</th>
          <th scope="col" class="py-3 pr-4">Divisão</th>
          <th scope="col" class="py-3 pr-4 text-right">Minha parte</th>
          <th scope="col" class="py-3 pr-4">Situação</th>
          <th scope="col" class="py-3 text-right">Ações</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-borda">
        <tr v-for="conta in contas" :key="conta.id">
          <td class="py-3 pr-4">
            <span class="block font-semibold break-words">{{ conta.descricao }}</span>
            <span class="block text-[13px] text-texto-suave">
              {{ conta.categoria }} · {{ FORMAS[conta.formaPagamento] }}
            </span>
            <span v-if="ehPrivado(conta, eu, percentualDono)" class="text-[13px] text-texto-suave">
              <span aria-hidden="true">🔒</span> Privado, só você vê
            </span>
          </td>
          <td class="py-3 pr-4 whitespace-nowrap">
            Dia {{ conta.diaVencimento }}
            <span v-if="conta.mesInicio > mesAtual" class="block text-[13px] text-texto-suave">
              Começa em {{ nomeDoMes(conta.mesInicio) }}
            </span>
          </td>
          <td class="py-3 pr-4">{{ nomeDe(membros, conta.pagoPor) }}</td>
          <td class="py-3 pr-4 text-right font-semibold whitespace-nowrap tabular-nums">
            {{ formatarCentavos(conta.valor) }}
          </td>
          <td class="py-3 pr-4">
            <span
              class="selo rounded-lg bg-primaria-suave px-2 py-1 text-xs font-semibold whitespace-nowrap"
            >
              {{ seloDaDivisao(conta.divisao, eu, membros, percentualDono) }}
            </span>
          </td>
          <td class="minha-parte py-3 pr-4 text-right whitespace-nowrap tabular-nums">
            <span class="block font-semibold">{{ formatarCentavos(conta.minhaParte) }}</span>
            <span class="text-[13px] text-texto-suave">
              {{ minhaParte(conta, eu, percentualDono).percentual }}%
            </span>
          </td>
          <td class="situacao py-3 pr-4">
            <span
              class="rounded-lg border border-borda px-2 py-1 text-xs font-semibold"
              :class="conta.ativa ? 'bg-primaria-suave' : 'bg-fundo-suave text-texto-suave'"
            >
              {{ conta.ativa ? 'Ativa' : 'Inativa' }}
            </span>
          </td>
          <td class="py-3 text-right whitespace-nowrap">
            <template v-if="conta.podeEditar">
              <button
                type="button"
                :class="[acao, 'text-primaria']"
                :aria-label="`Editar ${conta.descricao}`"
                @click="$emit('editar', conta)"
              >
                Editar
              </button>
              <button
                v-if="conta.ativa"
                type="button"
                :class="[acao, 'text-erro']"
                :aria-label="`Desativar ${conta.descricao}`"
                @click="$emit('desativar', conta)"
              >
                Desativar
              </button>
              <button
                v-else
                type="button"
                :class="[acao, 'text-primaria']"
                :aria-label="`Reativar ${conta.descricao}`"
                :disabled="reativando !== null"
                @click="$emit('reativar', conta)"
              >
                {{ reativando === conta.id ? 'Reativando...' : 'Reativar' }}
              </button>
            </template>
            <span v-else class="text-[13px] text-texto-suave">Só quem paga altera</span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
