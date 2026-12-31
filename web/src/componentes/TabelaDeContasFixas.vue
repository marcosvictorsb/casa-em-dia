<script setup lang="ts">
import { formatarCentavos, type Pessoa } from '@financeiro/dominio'
import {
  ehPrivado,
  FORMAS,
  minhaParte,
  nomeDe,
  nomeDoMes,
} from '../lancamentos/textos'
import type { ContaFixa, Membro } from '../lancamentos/tipos'
import { CORES_DA_PESSOA } from './aparencia'
import IconeMaterial from './IconeMaterial.vue'
import SeloDaDivisao from './SeloDaDivisao.vue'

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
  'inline-flex max-lg:size-11 size-10 cursor-pointer items-center justify-center rounded-xl border border-borda hover:bg-fundo-suave focus-visible:outline-2 focus-visible:outline-primaria disabled:cursor-wait disabled:opacity-60'
</script>

<template>
  <!-- No telefone cada linha vira um cartão -->
  <div class="md:overflow-x-auto">
    <table class="w-full text-left text-sm max-md:block" role="table">
      <thead class="text-xs text-texto-suave max-md:sr-only" role="rowgroup">
        <tr class="border-b border-borda" role="row">
          <th role="columnheader" scope="col" class="py-3 pr-3">Conta</th>
          <th role="columnheader" scope="col" class="py-3 pr-3">Quem paga</th>
          <th role="columnheader" scope="col" class="py-3 pr-3">Divisão</th>
          <th role="columnheader" scope="col" class="py-3 pr-3 text-right">Minha parte</th>
          <th role="columnheader" scope="col" class="py-3 pr-3 text-right">Valor por mês</th>
          <th role="columnheader" scope="col" class="py-3 pr-3">Situação</th>
          <th role="columnheader" scope="col" class="py-3 text-right">Ações</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-borda max-md:flex max-md:flex-col max-md:gap-3 max-md:divide-y-0" role="rowgroup">
        <tr
          v-for="conta in contas"
          :key="conta.id"
          role="row"
          class="h-[4.7rem] max-md:grid max-md:h-auto max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center max-md:gap-x-3 max-md:gap-y-2 max-md:rounded-2xl max-md:border max-md:border-borda max-md:bg-white max-md:p-4"
        >
          <td role="cell" class="py-3 pr-3 max-md:col-start-1 max-md:row-start-1 max-md:self-start max-md:p-0">
            <span class="block font-semibold break-words">{{ conta.descricao }}</span>
            <span class="mt-0.5 block text-[13px] text-texto-suave">
              Dia {{ conta.diaVencimento }} · {{ FORMAS[conta.formaPagamento] }} ·
              {{ conta.categoria }}
            </span>
            <span v-if="conta.mesInicio > mesAtual" class="block text-[13px] text-texto-suave">
              Começa em {{ nomeDoMes(conta.mesInicio) }}
            </span>
            <span
              v-if="ehPrivado(conta, eu, percentualDono)"
              class="flex items-center gap-1 text-[13px] text-texto-suave"
            >
              <IconeMaterial nome="lock" class="!size-3.5" />
              Privado, só você vê
            </span>
          </td>
          <td role="cell" class="py-3 pr-3 max-md:col-start-1 max-md:row-start-2 max-md:p-0">
            <span
              class="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold"
              :class="CORES_DA_PESSOA[conta.pagoPor]"
            >
              <IconeMaterial nome="person" class="!size-3.5" />
              {{ nomeDe(membros, conta.pagoPor) }}
            </span>
          </td>
          <td
            role="cell"
            class="py-3 pr-3 max-md:col-start-2 max-md:row-start-2 max-md:justify-self-end max-md:p-0"
          >
            <SeloDaDivisao
              :divisao="conta.divisao"
              :eu="eu"
              :membros="membros"
              :percentual-dono="percentualDono"
            />
          </td>
          <td
            role="cell"
            class="minha-parte py-3 pr-3 text-right whitespace-nowrap tabular-nums max-md:col-start-2 max-md:row-start-3 max-md:p-0 max-md:before:block max-md:before:text-xs max-md:before:text-texto-suave max-md:before:content-['Minha_parte']"
          >
            <span class="block font-semibold">{{ formatarCentavos(conta.minhaParte) }}</span>
            <span class="text-[13px] text-texto-suave">
              {{ minhaParte(conta, eu, percentualDono).percentual }}%
            </span>
          </td>
          <td
            role="cell"
            class="py-3 pr-3 text-right font-semibold whitespace-nowrap tabular-nums max-md:col-start-2 max-md:row-start-1 max-md:self-start max-md:p-0 max-md:text-lg"
          >
            {{ formatarCentavos(conta.valor) }}
          </td>
          <td role="cell" class="situacao py-3 pr-3 max-md:col-start-1 max-md:row-start-3 max-md:p-0">
            <span
              class="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold"
              :class="
                conta.ativa
                  ? 'bg-sucesso-suave text-sucesso-texto'
                  : 'bg-fundo-medio text-texto-suave'
              "
            >
              <IconeMaterial :nome="conta.ativa ? 'check_circle' : 'pause_circle'" class="!size-3.5" />
              {{ conta.ativa ? 'Ativa' : 'Inativa' }}
            </span>
          </td>
          <td
            role="cell"
            class="py-3 text-right whitespace-nowrap max-md:col-span-2 max-md:row-start-4 max-md:p-0"
          >
            <div v-if="conta.podeEditar" class="flex justify-end gap-1 max-md:gap-2">
              <button
                type="button"
                :class="[acao, 'text-primaria']"
                :aria-label="`Editar ${conta.descricao}`"
                title="Editar"
                @click="$emit('editar', conta)"
              >
                <IconeMaterial nome="edit" class="!size-5" />
              </button>
              <button
                v-if="conta.ativa"
                type="button"
                :class="[acao, 'text-erro']"
                :aria-label="`Desativar ${conta.descricao}`"
                title="Desativar"
                @click="$emit('desativar', conta)"
              >
                <IconeMaterial nome="pause_circle" class="!size-5" />
              </button>
              <button
                v-else
                type="button"
                :class="[acao, 'text-primaria', reativando === conta.id && '!w-auto gap-1 px-3']"
                :aria-label="`${reativando === conta.id ? 'Reativando' : 'Reativar'} ${conta.descricao}`"
                title="Reativar"
                :aria-busy="reativando === conta.id"
                :disabled="reativando !== null"
                @click="$emit('reativar', conta)"
              >
                <IconeMaterial nome="play_circle" class="!size-5" />
                <span v-if="reativando === conta.id" class="text-xs font-semibold">
                  Reativando...
                </span>
              </button>
            </div>
            <span v-else class="inline-block w-20 text-xs whitespace-normal text-texto-suave max-md:w-auto">
              Só quem paga altera
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
