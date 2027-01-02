<script setup lang="ts">
import { formatarCentavos, totalDosValores } from '@financeiro/dominio'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, shallowReactive, watch } from 'vue'
import type { ErroDaApi } from '../api'
import AvisoDePrevisao from '../componentes/AvisoDePrevisao.vue'
import BarraSuperior from '../componentes/BarraSuperior.vue'
import IconeMaterial from '../componentes/IconeMaterial.vue'
import type { NomeDoIcone } from '../componentes/icones'
import {
  botaoFlutuante,
  botaoPerigo,
  botaoPrincipal,
  botaoSecundario,
  botoesDaJanela,
  campo,
  rodapeDaJanela,
} from '../componentes/botoes'
import JanelaDeContaFixa from '../componentes/JanelaDeContaFixa.vue'
import JanelaDeGasto from '../componentes/JanelaDeGasto.vue'
import JanelaModal from '../componentes/JanelaModal.vue'
import SeletorDeMes from '../componentes/SeletorDeMes.vue'
import TabelaDeLancamentos from '../componentes/TabelaDeLancamentos.vue'
import { MAXIMO_EM_LOTE, podeSelecionar } from '../lancamentos/selecao'
import {
  hoje,
  nomeDe,
  nomeDoMes,
  outraPessoa,
  passaNoFiltro,
  semAcento,
  type Filtro,
} from '../lancamentos/textos'
import type { Lancamento, LancamentosDoMes, Membro, Opcoes } from '../lancamentos/tipos'
import { useCasa } from '../stores/casa'
import { useSessao } from '../stores/sessao'

const sessao = useSessao()
const casa = useCasa()
// Depois de um 401 a tela ainda existe por um instante, sem usuário
const eu = computed(() => sessao.usuario?.pessoa ?? 'dono')

// Os dados ficam só nesta tela: ao sair, são descartados com ela
const { mes } = storeToRefs(casa)
const membros = ref<Membro[]>([])
const opcoes = ref<Opcoes | null>(null)
const doMes = ref<LancamentosDoMes | null>(null)
const erro = ref('')
let ultimoPedido = 0

async function carregar() {
  const pedido = ++ultimoPedido
  const mesPedido = mes.value
  erro.value = ''
  if (doMes.value?.mes !== mesPedido) doMes.value = null
  try {
    if (!opcoes.value) {
      const [pessoas, lidas] = await Promise.all([
        sessao.pedirLogado<Membro[]>('/api/pessoas'),
        sessao.pedirLogado<Opcoes>('/api/opcoes'),
      ])
      membros.value = pessoas
      casa.membros = pessoas
      opcoes.value = lidas
    }
    const resposta = await sessao.pedirLogado<LancamentosDoMes>(
      `/api/lancamentos?mes=${mesPedido}`,
    )
    if (!(await sessao.conferir())) return
    // Resposta de um mês que já não está na tela é ignorada
    if (pedido !== ultimoPedido) return
    doMes.value = resposta
    casa.percentualDono = resposta.percentualDono
  } catch (falha) {
    if (pedido !== ultimoPedido) return
    doMes.value = null
    erro.value = (falha as Error).message
  }
}

onMounted(carregar)
watch(mes, carregar)

const busca = ref('')
const filtro = ref<Filtro>('todos')
const filtros = computed<{ valor: Filtro; rotulo: string; icone?: NomeDoIcone }[]>(() => [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'divididos', rotulo: 'Divididos', icone: 'group' },
  { valor: 'meus', rotulo: 'Só meus', icone: 'lock' },
  { valor: 'daOutra', rotulo: `De ${nomeDe(membros.value, outraPessoa(eu.value))}`, icone: 'person' },
  { valor: 'cartao', rotulo: 'Cartão', icone: 'credit_card' },
])

const visiveis = computed(() => {
  if (!doMes.value) return []
  const { lancamentos, percentualDono } = doMes.value
  const procurado = semAcento(busca.value.trim())
  return lancamentos
    .filter((item) => passaNoFiltro(item, filtro.value, eu.value, percentualDono))
    .filter((item) => semAcento(`${item.descricao} ${item.categoria}`).includes(procurado))
    .reverse()
})

/** Soma o que está na tabela. A API só manda o que quem está logado pode ver. */
const totalVisivel = computed(() => totalDosValores(visiveis.value))
const oQueSoma = computed(() => {
  const total = doMes.value?.lancamentos.length ?? 0
  const nome = total === 1 ? 'lançamento' : 'lançamentos'
  const previsto = doMes.value?.previsao ? ' previsto' : ''
  return visiveis.value.length === total
    ? `${total} ${nome} · total${previsto} do mês que você vê`
    : `${visiveis.value.length} de ${total} ${nome} · total${previsto} dos filtrados`
})

/** `undefined`: janela fechada. `null`: gasto novo. */
const emEdicao = ref<Lancamento | null>()

function salvo(lancamento: Lancamento) {
  emEdicao.value = undefined
  // Mostra o mês em que o gasto foi parar
  if (lancamento.mes === mes.value) carregar()
  else mes.value = lancamento.mes
}

/** Lançamento que está virando conta fixa. */
const paraFixar = ref<Lancamento | null>(null)
const mesDeHoje = hoje().slice(0, 7)
// A conta fixa vale com o percentual do mês atual, que pode não ser o do mês aberto
const percentualDeHoje = ref(0)

async function pedirParaFixar(item: Lancamento) {
  if (!doMes.value) return
  let percentual = doMes.value.percentualDono
  if (doMes.value.mes !== mesDeHoje) {
    try {
      const contas = await sessao.pedirLogado<{ percentualDono: number }>('/api/contas-fixas')
      percentual = contas.percentualDono
    } catch {
      // Só a prévia da divisão usa o número: a janela abre com o do mês aberto
    }
  }
  percentualDeHoje.value = percentual
  paraFixar.value = item
}

function fixada() {
  paraFixar.value = null
  carregar()
}

const marcados = shallowReactive(new Set<number | string>())
// O que sai da tela não pode continuar marcado sem a pessoa ver
watch([mes, filtro, busca], () => marcados.clear())

const selecionaveis = computed(() => visiveis.value.filter(podeSelecionar))
const selecionados = computed(() => selecionaveis.value.filter((item) => marcados.has(item.id)))
const totalSelecionado = computed(() => totalDosValores(selecionados.value))
const todosMarcados = computed(
  () => selecionados.value.length > 0 && selecionados.value.length === selecionaveis.value.length,
)
const quantos = (n: number) => `${n} ${n === 1 ? 'lançamento' : 'lançamentos'}`

const acimaDoLimite = computed(() => Math.max(0, selecionados.value.length - MAXIMO_EM_LOTE))
const emMilhar = (n: number) => n.toLocaleString('pt-BR')

function marcar(item: Lancamento, marcado: boolean) {
  if (marcado) marcados.add(item.id)
  else marcados.delete(item.id)
}

function marcarTodos(evento: Event) {
  const { checked } = evento.target as HTMLInputElement
  for (const item of selecionaveis.value) marcar(item, checked)
}

/** Só muda algo no telefone, onde as caixas e a barra ficam escondidas fora deste modo. */
const selecionando = ref(false)
const modoDeSelecao = computed(
  () => selecionaveis.value.length > 0 && (selecionando.value || selecionados.value.length > 0),
)
function sairDaSelecao() {
  selecionando.value = false
  marcados.clear()
}
watch(mes, () => (selecionando.value = false))

/** No telefone os filtros ficam atrás de um botão. */
const filtrosAbertos = ref(false)
const rotuloDoFiltro = computed(
  () => filtros.value.find((item) => item.valor === filtro.value)!.rotulo,
)

/** O que a janela de exclusão vai apagar: um lançamento ou os marcados. */
const paraExcluir = ref<Lancamento | 'selecionados' | null>(null)
const emLote = computed(() => paraExcluir.value === 'selecionados')
const aExcluir = computed(() => {
  if (!paraExcluir.value) return []
  return paraExcluir.value === 'selecionados' ? selecionados.value : [paraExcluir.value]
})
/** A lista recarregou e nenhum dos marcados continua nela. */
const semMarcados = computed(() => emLote.value && !aExcluir.value.length)
const foraDoLimite = computed(() => emLote.value && acimaDoLimite.value > 0)
const deContaFixa = computed(() => aExcluir.value.filter((item) => item.contaFixa).length)
const excluindo = ref(false)
const erroAoExcluir = ref('')

function pedirExclusao(alvo: Lancamento | 'selecionados') {
  erroAoExcluir.value = ''
  paraExcluir.value = alvo
}

async function excluir() {
  const itens = aExcluir.value
  if (!itens.length || excluindo.value || foraDoLimite.value) return
  excluindo.value = true
  erroAoExcluir.value = ''
  try {
    if (emLote.value) {
      await sessao.pedirLogado('/api/lancamentos/excluir', {
        metodo: 'POST',
        corpo: { ids: itens.map((item) => item.id) },
      })
      sairDaSelecao()
    } else {
      await sessao.pedirLogado(`/api/lancamentos/${itens[0]!.id}`, { metodo: 'DELETE' })
    }
    paraExcluir.value = null
    await carregar()
  } catch (falha) {
    const { message, status } = falha as ErroDaApi
    erroAoExcluir.value = message
    if (status === 403 || status === 404) await carregar()
  } finally {
    excluindo.value = false
  }
}
</script>

<template>
  <BarraSuperior titulo="Lançamentos">
    <SeletorDeMes v-model="mes" />
    <template #acao>
      <button
        type="button"
        :class="[botaoPrincipal, botaoFlutuante, 'novo-gasto', modoDeSelecao && 'max-md:hidden']"
        :disabled="!doMes"
        @click="emEdicao = null"
      >
        <IconeMaterial nome="add" class="!size-5" />
        Novo gasto
      </button>
    </template>
  </BarraSuperior>

  <div
    class="flex flex-col gap-4 p-4 md:gap-6 md:p-8"
    :class="
      acimaDoLimite ? 'max-md:pb-72' : modoDeSelecao ? 'max-md:pb-52' : 'max-md:pb-24'
    "
  >
    <section v-if="erro" class="rounded-2xl bg-erro-suave p-6 text-erro">
      <p class="mb-3 text-sm" role="alert">{{ erro }}</p>
      <button type="button" :class="[botaoSecundario, 'tentar']" @click="carregar">
        Tentar novamente
      </button>
    </section>

    <p v-else-if="!doMes || !opcoes" class="p-10 text-center text-texto-suave" role="status">
      Carregando lançamentos...
    </p>

    <template v-else>
      <AvisoDePrevisao v-if="doMes.previsao" :mes="doMes.mes" />

      <section
        v-if="doMes.lancamentos.length === 0"
        class="rounded-2xl border border-borda bg-white p-10 text-center"
      >
        <p class="font-semibold">Nenhum lançamento em {{ nomeDoMes(mes) }}</p>
        <p class="mt-1 text-sm text-texto-suave">
          <template v-if="doMes.previsao">Também não há contas fixas nem parcelas previstas. </template>
          Use "Novo gasto" para registrar o primeiro.
        </p>
      </section>

      <template v-else>
        <section class="flex flex-col gap-3 rounded-2xl border border-borda bg-white p-4 md:gap-4 md:p-6">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div class="relative w-full md:max-w-md">
              <IconeMaterial
                nome="search"
                class="pointer-events-none absolute top-1/2 left-3 !size-5 -translate-y-1/2 text-texto-suave"
              />
              <input
                v-model="busca"
                type="search"
                aria-label="Buscar por descrição ou categoria"
                placeholder="Buscar por descrição ou categoria..."
                :class="[campo, '!bg-fundo-suave !pl-10 max-md:placeholder:text-sm']"
              />
            </div>
            <p class="resumo flex items-baseline gap-4 max-md:w-full max-md:justify-between" role="status">
              <span class="text-[13px] text-texto-suave">{{ oQueSoma }}</span>
              <span class="total-visivel font-titulo text-xl font-semibold tabular-nums">
                {{ formatarCentavos(totalVisivel) }}
              </span>
            </p>
          </div>
          <div class="flex flex-wrap gap-2 md:hidden">
            <button
              type="button"
              :class="[botaoSecundario, 'abrir-filtros flex-1 !px-3 whitespace-nowrap']"
              :aria-expanded="filtrosAbertos"
              aria-controls="filtros"
              @click="filtrosAbertos = !filtrosAbertos"
            >
              <IconeMaterial nome="filter_list" class="!size-5" />
              Filtros: {{ rotuloDoFiltro }}
            </button>
            <button
              v-if="selecionaveis.length"
              type="button"
              :class="[botaoSecundario, 'modo-selecao !px-3']"
              :aria-pressed="modoDeSelecao"
              @click="modoDeSelecao ? sairDaSelecao() : (selecionando = true)"
            >
              <IconeMaterial :nome="modoDeSelecao ? 'close' : 'checklist'" class="!size-5" />
              {{ modoDeSelecao ? 'Cancelar seleção' : 'Selecionar' }}
            </button>
          </div>
          <div
            id="filtros"
            class="flex flex-wrap gap-2"
            :class="!filtrosAbertos && 'max-md:hidden'"
            role="group"
            aria-label="Filtros"
          >
            <button
              v-for="item in filtros"
              :key="item.valor"
              type="button"
              class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaria"
              :class="
                filtro === item.valor
                  ? 'border-primaria bg-primaria text-white'
                  : 'border-borda bg-fundo-suave text-texto-suave'
              "
              :aria-pressed="filtro === item.valor"
              @click="filtro = item.valor"
            >
              <IconeMaterial v-if="item.icone" :nome="item.icone" />
              {{ item.rotulo }}
            </button>
          </div>
        </section>

        <div
          v-if="selecionaveis.length"
          class="barra-de-selecao sticky top-0 z-10 flex min-h-[4.25rem] flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-borda bg-white px-6 py-3 max-md:fixed max-md:inset-x-0 max-md:top-auto max-md:bottom-[var(--altura-menu)] max-md:z-20 max-md:gap-x-4 max-md:rounded-none max-md:border-x-0 max-md:px-4 max-md:py-2 max-md:shadow-lg"
          :class="!modoDeSelecao && 'max-md:hidden'"
        >
          <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              class="selecionar-todos size-5 accent-primaria"
              :checked="todosMarcados"
              :indeterminate="selecionados.length > 0 && !todosMarcados"
              @change="marcarTodos"
            />
            Selecionar todos
          </label>
          <p class="selecao text-sm text-texto-suave tabular-nums" role="status">
            <template v-if="selecionados.length">
              {{ selecionados.length }}
              {{ selecionados.length === 1 ? 'selecionado' : 'selecionados' }} ·
              <strong class="text-texto">{{ formatarCentavos(totalSelecionado) }}</strong>
            </template>
          </p>
          <button
            v-if="selecionados.length"
            type="button"
            :class="[botaoPerigo, 'excluir-selecionados ml-auto max-md:w-full']"
            :disabled="acimaDoLimite > 0"
            :aria-describedby="acimaDoLimite ? 'limite-do-lote' : undefined"
            @click="pedirExclusao('selecionados')"
          >
            <IconeMaterial nome="delete" class="!size-5" />
            Excluir selecionados
          </button>
          <p v-if="acimaDoLimite" id="limite-do-lote" class="limite w-full text-sm text-erro" role="alert">
            Dá para excluir até {{ emMilhar(MAXIMO_EM_LOTE) }} lançamentos por vez. Desmarque
            {{ emMilhar(acimaDoLimite) }} para continuar.
          </p>
        </div>

        <TabelaDeLancamentos
          v-if="visiveis.length"
          :lancamentos="visiveis"
          :eu="eu"
          :membros="membros"
          :percentual-dono="doMes.percentualDono"
          :selecionados="marcados"
          :selecionando="modoDeSelecao"
          @marcar="marcar"
          @editar="emEdicao = $event"
          @excluir="pedirExclusao"
          @tornar-fixa="pedirParaFixar"
        />
        <p v-else class="rounded-2xl border border-borda bg-white p-10 text-center text-texto-suave">
          Nenhum lançamento encontrado com essa busca ou filtro.
        </p>
      </template>
    </template>
  </div>

  <JanelaDeGasto
    v-if="emEdicao !== undefined && opcoes && doMes"
    :lancamento="emEdicao"
    :mes-aberto="doMes.mes"
    :percentual-aberto="doMes.percentualDono"
    :eu="eu"
    :membros="membros"
    :opcoes="opcoes"
    @fechar="emEdicao = undefined"
    @salvo="salvo"
    @desatualizado="carregar"
  />

  <JanelaDeContaFixa
    v-if="paraFixar && opcoes && doMes"
    :conta="null"
    :origem="paraFixar"
    :mes-atual="mesDeHoje"
    :percentual-dono="percentualDeHoje"
    :eu="eu"
    :membros="membros"
    :opcoes="opcoes"
    @fechar="paraFixar = null"
    @salva="fixada"
    @desatualizada="carregar"
  />

  <JanelaModal
    v-if="paraExcluir"
    :titulo="emLote ? 'Excluir lançamentos selecionados?' : 'Excluir gasto?'"
    :ocupada="excluindo"
    @fechar="paraExcluir = null"
  >
    <p v-if="semMarcados" class="sem-marcados text-sm" role="status">
      <template v-if="doMes">
        Os lançamentos marcados não estão mais na lista. Eles podem ter sido excluídos ou alterados
        em outra aba. Não há nada para excluir.
      </template>
      <template v-else>
        Não foi possível atualizar a lista. Feche esta janela e tente novamente.
      </template>
    </p>
    <p v-else-if="emLote" class="quantidade text-sm">
      {{ quantos(aExcluir.length) }}, total de
      {{ formatarCentavos(totalDosValores(aExcluir)) }}. Não dá para desfazer.
    </p>
    <p v-else-if="aExcluir[0]" class="text-sm">
      {{ aExcluir[0].descricao }}, {{ formatarCentavos(aExcluir[0].valor) }}. Não é possível
      desfazer.
    </p>
    <p v-if="deContaFixa" class="aviso-conta-fixa mt-2 text-sm">
      <template v-if="emLote">
        {{ deContaFixa }} {{ deContaFixa === 1 ? 'vem de conta fixa' : 'vêm de contas fixas' }}. A
        exclusão vale só para este mês: a conta fixa não recria o que for excluído.
      </template>
      <template v-else>
        A exclusão vale só para este mês: a conta fixa não recria este gasto.
      </template>
    </p>
    <p
      v-if="erroAoExcluir && !(semMarcados && doMes)"
      class="mt-3 rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro"
      role="alert"
    >
      {{ erroAoExcluir }}
    </p>
    <div :class="rodapeDaJanela">
      <div :class="[botoesDaJanela, 'mt-6']">
      <button
        type="button"
        :class="botaoSecundario"
        :disabled="excluindo"
        @click="paraExcluir = null"
      >
        {{ semMarcados ? 'Fechar' : 'Cancelar' }}
      </button>
      <button
        v-if="!semMarcados"
        type="button"
        :class="[botaoPerigo, 'confirmar-exclusao']"
        :disabled="excluindo || !aExcluir.length || foraDoLimite"
        @click="excluir"
      >
        {{ excluindo ? 'Excluindo...' : 'Excluir' }}
      </button>
      </div>
    </div>
  </JanelaModal>
</template>
