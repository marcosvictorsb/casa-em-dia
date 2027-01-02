<script setup lang="ts">
import {
  ehPagamentoDeFatura,
  formatarCentavos,
  podeSerContaFixa,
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
import type { ContaDoMes, ItemEmRevisao, Membro } from '../lancamentos/tipos'
import { contaVinculada } from '../lancamentos/vinculo'
import { CORES_DA_PESSOA, ICONES_DA_DIVISAO, iconeDaCategoria } from './aparencia'
import { botaoPrincipal, botaoSecundario } from './botoes'
import IconeMaterial from './IconeMaterial.vue'
import type { NomeDoIcone } from './icones'
import VinculoDaContaFixa from './VinculoDaContaFixa.vue'

const props = defineProps<{
  percentualDono: number
  ignorados: number
  contas: ContaDoMes[]
  eu: Pessoa
  membros: Membro[]
  enviando: boolean
  erro: string
}>()
defineEmits<{ confirmar: [] }>()

const itens = defineModel<ItemEmRevisao[]>({ required: true })

type Tipo = DivisaoSugerida['tipo']

const AVISOS_DA_PARCELA = {
  confirmada: 'Já prevista: mesma categoria e divisão',
  emDuvida: 'Parecida com mais de uma compra: confira a divisão',
}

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

// Nos vinculados vale a divisão da conta fixa
const dividirSelecionados = (tipo: Tipo) =>
  selecionados.value
    .filter((item) => contaVinculada(item) === null)
    .forEach((item) => (item.divisao = { tipo }))
const incluirSelecionados = (incluir: boolean) =>
  selecionados.value.forEach((item) => (item.incluir = incluir))

const vinculados = computed(() => incluidos.value.filter((item) => contaVinculada(item) !== null))
/** A revisão não sabe a divisão das contas fixas: as partes são só dos outros itens. */
const partes = computed(() =>
  totalDasPartes(
    incluidos.value.filter((item) => contaVinculada(item) === null),
    props.percentualDono,
  ),
)

const podeVincular = (item: ItemEmRevisao) =>
  props.contas.length > 0 && item.incluir && !item.jaImportado && podeSerContaFixa(item)

const emUsoFora = (item: ItemEmRevisao) =>
  new Set(
    itens.value.flatMap((outro) => {
      const id = contaVinculada(outro)
      return outro !== item && id !== null ? [id] : []
    }),
  )

function vincular(item: ItemEmRevisao, id: number | null) {
  // Um item desmarcado pode ter guardado a mesma conta: ela passa para este
  if (id !== null) {
    itens.value.forEach((outro) => {
      if (outro.contaFixaId === id) outro.contaFixaId = null
    })
  }
  item.contaFixaId = id
}
const totalIncluido = computed(() => totalDosValores(incluidos.value))
/** Sem o pagamento da fatura anterior, que não é gasto. */
const totalDaFatura = computed(() =>
  totalDosValores(itens.value.filter((item) => !ehPagamentoDeFatura(item))),
)

const acaoEmMassa = `${botaoSecundario} !gap-1 !px-3 !text-[13px]`
// Na linha do cartão, a caixa ganha área de toque
const toque = 'max-lg:flex max-lg:min-h-11 max-lg:min-w-11 max-lg:cursor-pointer max-lg:items-center'

const chip =
  'inline-flex max-lg:min-h-11 max-lg:justify-center min-h-9 cursor-pointer items-center gap-1 rounded-full border border-transparent bg-fundo-suave px-3 lg:max-xl:px-2 text-xs font-semibold whitespace-nowrap has-focus-visible:outline-2 has-focus-visible:outline-primaria has-disabled:cursor-default forced-colors:has-checked:border-[Highlight]'
</script>

<template>
  <!-- Ocupa o que sobra abaixo do título, para o rodapé ficar no fim da janela -->
  <div class="flex min-h-[calc(100vh-81px)] flex-col max-lg:min-h-0">
    <div class="flex flex-1 flex-col gap-4 p-4 md:gap-6 md:p-8">
      <div
        class="aviso-conta-fixa flex items-start gap-3 rounded-xl bg-aviso-suave px-4 py-3 text-sm text-aviso-texto"
      >
        <IconeMaterial nome="info" class="!size-5" />
        <p v-if="contas.length">
          <strong>Conta fixa paga no cartão não conta duas vezes.</strong> Se um item é uma conta fixa
          (por exemplo, a assinatura do YouTube), escolha a conta nele. O pagamento da fatura anterior
          já vem desmarcado.
        </p>
        <p v-else>
          Não há conta fixa deste mês para vincular. O pagamento da fatura anterior já vem desmarcado.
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
          class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-borda bg-white p-4 md:px-6"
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

        <!-- Oito colunas não cabem abaixo do computador: cada item vira um cartão -->
        <div
          class="relative rounded-2xl border-borda lg:overflow-x-auto lg:border lg:bg-white lg:px-2 lg:py-3 xl:px-6"
        >
          <table class="w-full text-left text-sm max-lg:block" role="table">
            <thead class="text-xs text-texto-suave max-lg:sr-only" role="rowgroup">
              <tr class="border-b border-borda" role="row">
                <th role="columnheader" scope="col" class="py-3 pr-3 lg:max-xl:pr-1.5"><span class="sr-only">Selecionar</span></th>
                <th role="columnheader" scope="col" class="py-3 pr-3 lg:max-xl:pr-1.5">Importar</th>
                <th role="columnheader" scope="col" class="py-3 pr-3 lg:max-xl:pr-1.5">Data</th>
                <th role="columnheader" scope="col" class="py-3 pr-3 lg:max-xl:pr-1.5">Lançamento</th>
                <th role="columnheader" scope="col" class="py-3 pr-3 lg:max-xl:pr-1.5">Categoria</th>
                <th role="columnheader" scope="col" class="py-3 pr-3 lg:max-xl:pr-1.5">Parcela</th>
                <th role="columnheader" scope="col" class="py-3 pr-3 lg:max-xl:pr-1.5 text-right">Valor</th>
                <th role="columnheader" scope="col" class="py-3 text-right">Divisão</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-borda max-lg:grid max-lg:grid-cols-1 max-lg:gap-3 max-lg:divide-y-0 md:max-lg:grid-cols-2" role="rowgroup">
              <tr
                v-for="item in itens"
                :key="item.chave"
                role="row"
                class="item h-[4.3rem] max-lg:grid max-lg:h-auto max-lg:grid-cols-[auto_minmax(0,1fr)_auto] max-lg:items-center max-lg:gap-x-2 max-lg:gap-y-2 max-lg:rounded-2xl max-lg:border max-lg:border-borda max-lg:p-3"
                :class="
                  contaVinculada(item) !== null
                    ? 'vinculado bg-aviso-suave/50'
                    : item.incluir
                      ? 'max-lg:bg-white'
                      : 'bg-fundo-suave text-texto-suave'
                "
              >
                <td role="cell" class="py-2 pr-3 lg:max-xl:pr-1.5 max-lg:col-start-1 max-lg:row-start-1 max-lg:p-0">
                  <label :class="[toque, 'max-lg:justify-center']">
                    <input
                      v-model="item.selecionado"
                      type="checkbox"
                      class="selecionar size-5"
                      :aria-label="`Selecionar ${item.descricao}`"
                      :disabled="enviando || item.jaImportado"
                    />
                  </label>
                </td>
                <td role="cell" class="py-2 pr-3 lg:max-xl:pr-1.5 max-lg:col-span-2 max-lg:col-start-1 max-lg:row-start-3 max-lg:p-0">
                  <label :class="[toque, 'gap-2 max-lg:px-3']">
                    <input
                      v-model="item.incluir"
                      type="checkbox"
                      class="incluir size-5"
                      :aria-label="`Importar ${item.descricao}`"
                      :disabled="enviando || item.jaImportado"
                    />
                    <span class="font-semibold lg:hidden" aria-hidden="true">Importar</span>
                  </label>
                </td>
                <td
                  role="cell"
                  class="py-2 pr-3 lg:max-xl:pr-1.5 text-[13px] whitespace-nowrap tabular-nums max-lg:col-start-2 max-lg:row-start-2 max-lg:p-0"
                  :title="dataCompleta(item.data)"
                >
                  <span class="max-lg:hidden">{{ dataCurta(item.data) }}</span>
                  <!-- No telefone não há como passar o mouse para ver o ano -->
                  <span class="lg:hidden">{{ dataCompleta(item.data) }}</span>
                </td>
                <td role="cell" class="py-2 pr-3 lg:max-xl:pr-1.5 max-lg:col-start-2 max-lg:row-start-1 max-lg:p-0">
                  <span class="descricao font-semibold wrap-anywhere">{{ item.descricao }}</span>
                  <span class="flex flex-wrap gap-1 text-xs font-semibold lg:min-w-30">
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
                    <span
                      v-if="contaVinculada(item) !== null"
                      class="selo-conta-fixa inline-flex items-center gap-1 rounded-full bg-aviso-suave px-2 text-aviso-texto"
                    >
                      <IconeMaterial nome="link" class="!size-3.5" />
                      Conta fixa
                    </span>
                  </span>
                  <span
                    v-if="item.parcelaPrevista && !item.jaImportado"
                    class="parcela-prevista mt-0.5 flex items-start gap-1 text-xs"
                    :class="item.parcelaPrevista === 'emDuvida' ? 'text-aviso-texto' : 'text-texto-suave'"
                  >
                    <IconeMaterial
                      :nome="item.parcelaPrevista === 'emDuvida' ? 'info' : 'event_repeat'"
                      class="!size-3.5 shrink-0"
                    />
                    {{ AVISOS_DA_PARCELA[item.parcelaPrevista] }}
                  </span>
                </td>
                <td
                  role="cell"
                  class="py-2 pr-3 lg:max-xl:pr-1.5 max-lg:col-start-3 max-lg:row-start-3 max-lg:justify-self-end max-lg:p-0 max-lg:text-[13px]"
                >
                  <span v-if="contaVinculada(item) !== null" class="text-xs text-texto-suave">
                    Da conta fixa
                  </span>
                  <span v-else class="flex items-center gap-1.5 lg:max-xl:flex-col lg:max-xl:items-start lg:max-xl:gap-0">
                    <IconeMaterial
                      :nome="iconeDaCategoria(item.categoria)"
                      class="!size-5 text-primaria"
                    />
                    {{ item.categoria }}
                  </span>
                </td>
                <td
                  role="cell"
                  class="py-2 pr-3 lg:max-xl:pr-1.5 text-[13px] whitespace-nowrap tabular-nums max-lg:col-start-3 max-lg:row-start-2 max-lg:p-0 max-lg:text-right max-lg:data-parcelada:before:content-['Parcela_']"
                  :data-parcelada="item.parcela ? '' : undefined"
                >
                  {{ item.parcela ? `${item.parcela.numero}/${item.parcela.total}` : 'À vista' }}
                </td>
                <td
                  role="cell"
                  class="py-2 pr-3 lg:max-xl:pr-1.5 text-right font-semibold whitespace-nowrap tabular-nums max-lg:col-start-3 max-lg:row-start-1 max-lg:p-0"
                >
                  {{ formatarCentavos(item.valor) }}
                </td>
                <td role="cell" class="py-2 text-right max-lg:col-span-3 max-lg:row-start-5 max-lg:p-0 max-lg:text-left">
                  <span v-if="item.jaImportado" class="text-xs">Não será importado de novo</span>
                  <fieldset v-else-if="contaVinculada(item) === null" :disabled="enviando">
                    <legend class="sr-only">Divisão de {{ item.descricao }}</legend>
                    <div class="flex justify-end gap-1 max-xl:grid max-lg:grid-cols-2 lg:max-xl:grid-cols-[repeat(2,max-content)]">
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
                    <!-- Só vem de uma parcela prevista: nenhuma das opções fica marcada -->
                    <p v-if="item.divisao.tipo === 'personalizado'" class="personalizada mt-1 text-xs">
                      Valor personalizado
                    </p>
                  </fieldset>
                  <VinculoDaContaFixa
                    v-if="podeVincular(item)"
                    :item="item"
                    :contas="contas"
                    :em-uso="emUsoFora(item)"
                    :desabilitado="enviando"
                    class="mt-1"
                    @escolher="vincular(item, $event)"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </div>

    <footer
      class="sticky bottom-[var(--altura-menu)] z-10 border-t border-borda bg-white px-4 py-3 md:px-8 md:py-4"
    >
      <p v-if="erro" class="mb-3 rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro" role="alert">
        {{ erro }}
      </p>
      <div class="flex items-center justify-between gap-4 max-md:flex-col max-md:items-stretch max-md:gap-2">
        <div class="totais flex min-w-0 flex-wrap items-center gap-x-6 gap-y-1 max-md:justify-between max-md:gap-x-2" role="status">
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
            <span :class="`parte-${pessoa} font-titulo text-base md:text-xl font-semibold tabular-nums`">
              {{ formatarCentavos(partes[pessoa]) }}
            </span>
          </p>
          <p class="total text-[13px] text-texto-suave tabular-nums max-md:w-full max-md:text-xs">
            A importar: {{ incluidos.length }} {{ incluidos.length === 1 ? 'item' : 'itens' }},
            {{ formatarCentavos(totalIncluido) }}
            <span class="block">Total da fatura: {{ formatarCentavos(totalDaFatura) }}</span>
            <span v-if="vinculados.length" class="fora-das-partes block">
              As partes não incluem {{ vinculados.length }}
              {{ vinculados.length === 1 ? 'item de conta fixa' : 'itens de conta fixa' }}
              ({{ formatarCentavos(totalDosValores(vinculados)) }}).
            </span>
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
