<script setup lang="ts">
import { formatarCentavos, type Pessoa } from '@financeiro/dominio'
import { podeSelecionar } from '../lancamentos/selecao'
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
  /** Ids marcados para a exclusão em lote. */
  selecionados: ReadonlySet<number | string>
  /** No telefone, as caixas só aparecem neste modo. */
  selecionando?: boolean
}>()
defineEmits<{
  editar: [Lancamento]
  excluir: [Lancamento]
  tornarFixa: [Lancamento]
  marcar: [item: Lancamento, marcado: boolean]
}>()

const acao =
  'inline-flex max-lg:size-11 size-10 cursor-pointer items-center justify-center rounded-xl hover:bg-fundo-suave focus-visible:outline-2 focus-visible:outline-primaria'

/** Por que a linha não tem botões. A parcela prevista depende da fatura, não só do mês. */
const semAcoes = (item: Lancamento) => {
  if (!item.previsto) return 'Só quem pagou altera'
  return item.parcela ? 'Disponível ao importar a fatura' : 'Disponível quando o mês chegar'
}
</script>

<template>
  <!-- No telefone cada linha vira um cartão. Os papéis mantêm a tabela para o leitor de tela -->
  <div
    class="rounded-2xl border-borda md:overflow-x-auto md:border md:bg-white md:px-2 md:py-3 xl:px-6"
  >
    <table class="w-full text-left text-sm max-md:block" role="table">
      <thead class="text-xs text-texto-suave max-md:sr-only" role="rowgroup">
        <tr class="border-b border-borda" role="row">
          <th role="columnheader" v-if="lancamentos.some(podeSelecionar)" scope="col" class="w-10 py-3 pr-3 md:max-xl:pr-1">
            <span class="sr-only">Seleção</span>
          </th>
          <th role="columnheader" scope="col" class="py-3 pr-3 md:max-xl:pr-1">Data</th>
          <th role="columnheader" scope="col" class="py-3 pr-3 md:max-xl:pr-1">Descrição</th>
          <th role="columnheader" scope="col" class="py-3 pr-3 md:max-xl:pr-1">Categoria</th>
          <th role="columnheader" scope="col" class="py-3 pr-3 md:max-xl:pr-1">Forma de pagamento</th>
          <th role="columnheader" scope="col" class="py-3 pr-3 md:max-xl:pr-1 text-right">Valor total</th>
          <th role="columnheader" scope="col" class="py-3 pr-3 md:max-xl:pr-1 text-right">Divisão</th>
          <th role="columnheader" scope="col" class="py-3 pr-3 md:max-xl:pr-1 text-right">Minha parte</th>
          <th role="columnheader" scope="col" class="py-3 text-right">Ações</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-borda max-md:flex max-md:flex-col max-md:gap-3 max-md:divide-y-0" role="rowgroup">
        <tr
          v-for="item in lancamentos"
          :key="item.id"
          role="row"
          class="h-[4.7rem] max-md:grid max-md:h-auto max-md:grid-cols-[auto_minmax(0,1fr)_auto] max-md:content-start max-md:gap-y-1 max-md:rounded-2xl max-md:border max-md:border-borda max-md:bg-white max-md:p-4"
        >
          <td
            v-if="lancamentos.some(podeSelecionar)"
            role="cell"
            class="py-3 pr-3 md:max-xl:pr-1 max-md:col-start-1 max-md:row-span-4 max-md:row-start-1 max-md:py-0"
            :class="!selecionando && 'max-md:hidden'"
          >
            <label
              v-if="podeSelecionar(item)"
              class="max-lg:flex max-lg:size-11 max-lg:cursor-pointer max-lg:items-center max-lg:justify-center"
            >
              <input
                type="checkbox"
                class="selecionar size-5 cursor-pointer accent-primaria"
                :checked="selecionados.has(item.id)"
                :aria-label="`Selecionar ${item.descricao}, ${formatarCentavos(item.valor)}, ${dataCurta(item.data)}`"
                @change="$emit('marcar', item, ($event.target as HTMLInputElement).checked)"
              />
            </label>
          </td>
          <td
            role="cell"
            class="py-3 pr-3 md:max-xl:pr-1 text-[13px] whitespace-nowrap text-texto-suave tabular-nums max-md:col-start-2 max-md:row-start-2 max-md:p-0"
          >
            {{ dataCurta(item.data) }}
          </td>
          <td role="cell" class="py-3 pr-3 md:max-xl:pr-1 max-md:col-start-2 max-md:row-start-1 max-md:p-0 max-md:pr-3">
            <div class="flex flex-wrap items-center gap-x-2 md:min-w-30">
              <IconeMaterial v-if="ehPrivado(item, eu, percentualDono)" nome="lock" />
              <span
                class="descricao font-semibold wrap-anywhere"
                :class="ehPrivado(item, eu, percentualDono) && 'max-md:max-w-[calc(100%-1.5rem)]'"
              >
                {{ item.descricao }}
              </span>
              <span
                v-if="item.contaFixa"
                class="selo-fixa rounded-md bg-fundo-medio px-2 text-xs font-semibold"
              >
                Fixa
              </span>
              <span
                v-if="item.parcela"
                class="parcela rounded-md bg-fundo-medio px-2 text-xs font-semibold whitespace-nowrap tabular-nums"
              >
                Parcela {{ item.parcela.numero }}/{{ item.parcela.total }}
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
          <td
            role="cell"
            class="py-3 pr-3 md:max-xl:pr-1 max-md:col-start-2 max-md:row-start-3 max-md:p-0 max-md:text-[13px] max-md:text-texto-suave"
          >
            <span class="flex items-center gap-1.5 md:max-xl:flex-col md:max-xl:items-start md:max-xl:gap-0">
              <IconeMaterial :nome="iconeDaCategoria(item.categoria)" class="!size-5 text-primaria" />
              {{ item.categoria }}
            </span>
          </td>
          <td
            role="cell"
            class="py-3 pr-3 md:max-xl:pr-1 text-[13px] text-texto-suave max-md:col-start-2 max-md:row-start-4 max-md:p-0"
          >
            <span class="flex items-center gap-1.5 md:max-xl:flex-col md:max-xl:items-start md:max-xl:gap-0">
              <IconeMaterial :nome="ICONES_DAS_FORMAS[item.formaPagamento]" />
              {{ FORMAS[item.formaPagamento] }}
            </span>
          </td>
          <td
            role="cell"
            class="py-3 pr-3 md:max-xl:pr-1 text-right font-semibold whitespace-nowrap tabular-nums max-md:col-start-3 max-md:row-start-1 max-md:p-0 max-md:text-lg"
          >
            {{ formatarCentavos(item.valor) }}
          </td>
          <td role="cell" class="py-3 pr-3 md:max-xl:pr-1 text-right max-md:col-start-3 max-md:row-start-2 max-md:p-0">
            <SeloDaDivisao
              :divisao="item.divisao"
              :eu="eu"
              :membros="membros"
              :percentual-dono="percentualDono"
            />
          </td>
          <td
            role="cell"
            class="minha-parte py-3 pr-3 md:max-xl:pr-1 text-right whitespace-nowrap tabular-nums max-md:col-start-3 max-md:row-span-2 max-md:row-start-3 max-md:p-0 max-md:before:block max-md:before:text-xs max-md:before:text-texto-suave max-md:before:content-['Minha_parte']"
          >
            <span class="block font-semibold">
              {{ formatarCentavos(minhaParte(item, eu, percentualDono).valor) }}
            </span>
            <span class="text-[13px] text-texto-suave">
              {{ minhaParte(item, eu, percentualDono).percentual }}%
            </span>
          </td>
          <td
            role="cell"
            class="py-3 text-right whitespace-nowrap max-md:col-span-3 max-md:col-start-1 max-md:row-start-5 max-md:p-0"
            :class="selecionando && 'max-md:hidden'"
          >
            <!-- No tablet e no computador estreito as ações ficam uma sobre a outra, para economizar largura -->
            <div v-if="item.podeEditar" class="md:max-xl:flex md:max-xl:flex-col md:max-xl:items-end max-lg:max-md:block">
              <!-- No telefone o botão leva o texto; no computador, só o ícone, como os vizinhos -->
              <button
                v-if="item.podeVirarContaFixa"
                type="button"
                :class="[acao, 'tornar-fixa text-primaria max-md:!w-auto max-md:gap-1.5 max-md:px-3']"
                :aria-label="`Tornar conta fixa: ${item.descricao}`"
                title="Tornar conta fixa"
                @click="$emit('tornarFixa', item)"
              >
                <IconeMaterial nome="event_repeat" class="!size-5" />
                <span class="text-sm font-semibold md:hidden">Tornar conta fixa</span>
              </button>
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
            </div>
            <span v-else class="inline-block w-20 md:max-xl:w-16 text-xs whitespace-normal text-texto-suave max-md:w-auto">
              {{ semAcoes(item) }}
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
