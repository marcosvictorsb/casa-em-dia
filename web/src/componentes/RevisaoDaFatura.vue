<script setup lang="ts">
import {
  ehPagamentoDeFatura,
  formatarCentavos,
  totalDasPartes,
  totalDosValores,
  type DivisaoSugerida,
  type Pessoa,
} from '@financeiro/dominio'
import { computed } from 'vue'
import {
  dataCompleta,
  dataCurta,
  nomeDe,
  outraPessoa,
  rotuloDoPercentual,
  tipoSoDe,
} from '../lancamentos/textos'
import type { ItemEmRevisao, Membro } from '../lancamentos/tipos'
import { CORES_DA_PESSOA, ICONES_DA_DIVISAO, iconeDaCategoria } from './aparencia'
import { botaoPrincipal, botaoSecundario } from './botoes'
import IconeMaterial from './IconeMaterial.vue'
import type { NomeDoIcone } from './icones'

const props = defineProps<{
  percentualDono: number
  ignorados: number
  eu: Pessoa
  membros: Membro[]
  enviando: boolean
  erro: string
}>()
defineEmits<{ confirmar: [] }>()

const itens = defineModel<ItemEmRevisao[]>({ required: true })

type Tipo = DivisaoSugerida['tipo']

const ela = computed(() => outraPessoa(props.eu))
const opcoes = computed<{ tipo: Tipo; rotulo: string; icone: NomeDoIcone }[]>(() => [
  { tipo: tipoSoDe(props.eu), rotulo: 'Só meu', icone: 'lock' },
  { tipo: 'meio', rotulo: '50/50', icone: ICONES_DA_DIVISAO.meio },
  { tipo: tipoSoDe(ela.value), rotulo: `De ${nomeDe(props.membros, ela.value)}`, icone: 'person' },
  { tipo: 'proporcional', rotulo: 'Proporcional', icone: ICONES_DA_DIVISAO.proporcional },
])

const marcada: Record<Tipo, string> = {
  soDono: 'has-checked:border-dono has-checked:bg-dono-suave has-checked:text-dono-texto',
  soOutra: 'has-checked:border-outra has-checked:bg-outra-suave has-checked:text-outra-texto',
  meio: 'has-checked:border-texto has-checked:bg-fundo-medio has-checked:text-texto',
  proporcional:
    'has-checked:border-primaria has-checked:bg-primaria-suave has-checked:text-primaria-texto',
}

/** Os já importados ficam travados: não entram em nenhuma ação. */
const livres = computed(() => itens.value.filter((item) => !item.jaImportado))
const selecionados = computed(() => livres.value.filter((item) => item.selecionado))
const incluidos = computed(() => livres.value.filter((item) => item.incluir))
const travados = computed(() => itens.value.length - livres.value.length)

const todosSelecionados = computed({
  get: () => livres.value.length > 0 && selecionados.value.length === livres.value.length,
  set: (marcar) => livres.value.forEach((item) => (item.selecionado = marcar)),
})

const dividirSelecionados = (tipo: Tipo) =>
  selecionados.value.forEach((item) => (item.divisao = { tipo }))
const incluirSelecionados = (incluir: boolean) =>
  selecionados.value.forEach((item) => (item.incluir = incluir))

const partes = computed(() => totalDasPartes(incluidos.value, props.percentualDono))
const totalIncluido = computed(() => totalDosValores(incluidos.value))
/** Sem o pagamento da fatura anterior, que não é gasto. */
const totalDaFatura = computed(() =>
  totalDosValores(itens.value.filter((item) => !ehPagamentoDeFatura(item))),
)

const acaoEmMassa = `${botaoSecundario} !gap-1 !px-3 !text-[13px]`

const chip =
  'inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full border border-transparent bg-fundo-suave px-3 text-xs font-semibold whitespace-nowrap has-focus-visible:outline-2 has-focus-visible:outline-primaria has-disabled:cursor-default forced-colors:has-checked:border-[Highlight]'
</script>

<template>
  <!-- Ocupa o que sobra abaixo do título, para o rodapé ficar no fim da janela -->
  <div class="flex min-h-[calc(100vh-81px)] flex-col">
    <div class="flex flex-1 flex-col gap-6 p-8">
      <div
        class="aviso-conta-fixa flex items-start gap-3 rounded-xl bg-aviso-suave px-4 py-3 text-sm text-aviso-texto"
      >
        <IconeMaterial nome="info" class="!size-5" />
        <p>
          <strong>Desmarque o que já é conta fixa.</strong> Se uma conta fixa é paga no cartão (por
          exemplo, a assinatura do YouTube), desmarque o item em "Importar". A vinculação com a fatura
          ainda não existe, e o valor seria contado duas vezes. O pagamento da fatura anterior já vem
          desmarcado.
        </p>
      </div>

      <p v-if="travados" class="text-sm text-texto-suave" role="status">
        {{
          livres.length === 0
            ? 'Todos os itens deste arquivo já foram importados.'
            : `${travados} ${travados === 1 ? 'item já foi importado e está travado' : 'itens já foram importados e estão travados'}.`
        }}
      </p>
      <p v-if="ignorados" class="text-sm text-texto-suave">
        {{ ignorados }}
        {{ ignorados === 1 ? 'item de valor zero ficou' : 'itens de valor zero ficaram' }} de fora.
      </p>

      <section
        v-if="itens.length === 0"
        class="rounded-2xl border border-borda bg-white p-10 text-center"
      >
        <p class="font-semibold">Nenhum item para importar</p>
        <p class="mt-1 text-sm text-texto-suave">Volte e escolha outro arquivo.</p>
      </section>

      <template v-else>
        <section
          class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-borda bg-white p-4 px-6"
        >
          <div class="flex items-center gap-4">
            <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
              <input
                v-model="todosSelecionados"
                type="checkbox"
                class="selecionar-todos size-5"
                :disabled="enviando || !livres.length"
              />
              Selecionar todos
            </label>
            <span class="quantos text-[13px] text-texto-suave" role="status">
              {{ selecionados.length }} {{ selecionados.length === 1 ? 'selecionado' : 'selecionados' }}
            </span>
          </div>
          <div
            class="em-massa flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Ações em massa"
          >
            <span class="text-[13px] text-texto-suave">Aplicar aos selecionados:</span>
            <button
              v-for="opcao in opcoes"
              :key="opcao.tipo"
              type="button"
              :class="[acaoEmMassa, '!rounded-full']"
              :disabled="enviando || !selecionados.length"
              @click="dividirSelecionados(opcao.tipo)"
            >
              <IconeMaterial :nome="opcao.icone" />
              {{ opcao.rotulo }}
              <template v-if="opcao.tipo === 'proporcional'">
                ({{ rotuloDoPercentual(percentualDono) }})
              </template>
            </button>
            <button
              type="button"
              :class="[acaoEmMassa, 'incluir-selecionados']"
              :disabled="enviando || !selecionados.length"
              @click="incluirSelecionados(true)"
            >
              Importar
            </button>
            <button
              type="button"
              :class="[acaoEmMassa, 'excluir-selecionados']"
              :disabled="enviando || !selecionados.length"
              @click="incluirSelecionados(false)"
            >
              Não importar
            </button>
          </div>
        </section>

        <div class="overflow-x-auto rounded-2xl border border-borda bg-white px-6 py-3">
          <table class="w-full text-left text-sm">
            <thead class="text-xs text-texto-suave">
              <tr class="border-b border-borda">
                <th scope="col" class="py-3 pr-3"><span class="sr-only">Selecionar</span></th>
                <th scope="col" class="py-3 pr-3">Importar</th>
                <th scope="col" class="py-3 pr-3">Data</th>
                <th scope="col" class="py-3 pr-3">Lançamento</th>
                <th scope="col" class="py-3 pr-3">Categoria</th>
                <th scope="col" class="py-3 pr-3">Parcela</th>
                <th scope="col" class="py-3 pr-3 text-right">Valor</th>
                <th scope="col" class="py-3 text-right">Divisão</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-borda">
              <tr
                v-for="item in itens"
                :key="item.chave"
                class="item h-[4.3rem]"
                :class="{ 'bg-fundo-suave text-texto-suave': !item.incluir }"
              >
                <td class="py-2 pr-3">
                  <input
                    v-model="item.selecionado"
                    type="checkbox"
                    class="selecionar size-5"
                    :aria-label="`Selecionar ${item.descricao}`"
                    :disabled="enviando || item.jaImportado"
                  />
                </td>
                <td class="py-2 pr-3">
                  <input
                    v-model="item.incluir"
                    type="checkbox"
                    class="incluir size-5"
                    :aria-label="`Importar ${item.descricao}`"
                    :disabled="enviando || item.jaImportado"
                  />
                </td>
                <td
                  class="py-2 pr-3 text-[13px] whitespace-nowrap tabular-nums"
                  :title="dataCompleta(item.data)"
                >
                  {{ dataCurta(item.data) }}
                </td>
                <td class="py-2 pr-3">
                  <span class="descricao font-semibold break-words">{{ item.descricao }}</span>
                  <span class="flex flex-wrap gap-1 text-xs font-semibold">
                    <span
                      v-if="item.jaImportado"
                      class="ja-importado inline-flex items-center gap-1 rounded-full bg-fundo-medio px-2"
                    >
                      <IconeMaterial nome="check_circle" class="!size-3.5" />
                      Já importado
                    </span>
                    <span
                      v-if="ehPagamentoDeFatura(item)"
                      class="pagamento-da-fatura rounded-full bg-aviso-suave px-2 text-aviso-texto"
                    >
                      Pagamento da fatura
                    </span>
                    <span
                      v-else-if="item.valor < 0"
                      class="estorno rounded-full bg-aviso-suave px-2 text-aviso-texto"
                    >
                      Estorno ou crédito
                    </span>
                  </span>
                </td>
                <td class="py-2 pr-3">
                  <span class="flex items-center gap-1.5">
                    <IconeMaterial
                      :nome="iconeDaCategoria(item.categoria)"
                      class="!size-5 text-primaria"
                    />
                    {{ item.categoria }}
                  </span>
                </td>
                <td class="py-2 pr-3 text-[13px] whitespace-nowrap tabular-nums">
                  {{ item.parcela ? `${item.parcela.numero}/${item.parcela.total}` : 'À vista' }}
                </td>
                <td class="py-2 pr-3 text-right font-semibold whitespace-nowrap tabular-nums">
                  {{ formatarCentavos(item.valor) }}
                </td>
                <td class="py-2 text-right">
                  <span v-if="item.jaImportado" class="text-xs">Não será importado de novo</span>
                  <fieldset v-else :disabled="enviando">
                    <legend class="sr-only">Divisão de {{ item.descricao }}</legend>
                    <div class="flex justify-end gap-1">
                      <label
                        v-for="opcao in opcoes"
                        :key="opcao.tipo"
                        :class="[chip, marcada[opcao.tipo]]"
                      >
                        <input
                          type="radio"
                          class="sr-only"
                          :name="`divisao-${item.chave}`"
                          :value="opcao.tipo"
                          :checked="item.divisao.tipo === opcao.tipo"
                          @change="item.divisao = { tipo: opcao.tipo }"
                        />
                        <IconeMaterial
                          v-if="item.divisao.tipo === opcao.tipo"
                          nome="check"
                          class="!size-3.5"
                        />
                        {{ opcao.rotulo }}
                      </label>
                    </div>
                  </fieldset>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </div>

    <footer class="sticky bottom-0 border-t border-borda bg-white px-8 py-4">
      <p v-if="erro" class="mb-3 rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro" role="alert">
        {{ erro }}
      </p>
      <div class="flex items-center justify-between gap-4">
        <div class="totais flex min-w-0 flex-wrap items-center gap-x-6 gap-y-1" role="status">
          <p
            v-for="pessoa in ['dono', 'outra'] as const"
            :key="pessoa"
            class="flex items-center gap-2"
          >
            <span
              class="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold"
              :class="CORES_DA_PESSOA[pessoa]"
            >
              <IconeMaterial nome="person" class="!size-3.5" />
              {{ nomeDe(membros, pessoa) }}
            </span>
            <span :class="`parte-${pessoa} font-titulo text-xl font-semibold tabular-nums`">
              {{ formatarCentavos(partes[pessoa]) }}
            </span>
          </p>
          <p class="total text-[13px] text-texto-suave tabular-nums">
            A importar: {{ incluidos.length }} {{ incluidos.length === 1 ? 'item' : 'itens' }},
            {{ formatarCentavos(totalIncluido) }}
            <span class="block">Total da fatura: {{ formatarCentavos(totalDaFatura) }}</span>
          </p>
        </div>
        <button
          type="button"
          :class="[botaoPrincipal, 'confirmar shrink-0']"
          :disabled="enviando || !incluidos.length"
          @click="$emit('confirmar')"
        >
          <IconeMaterial nome="check" />
          {{ enviando ? 'Importando...' : 'Confirmar importação' }}
        </button>
      </div>
    </footer>
  </div>
</template>
