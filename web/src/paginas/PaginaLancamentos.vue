<script setup lang="ts">
import { formatarCentavos, totalDosValores } from '@financeiro/dominio'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import type { ErroDaApi } from '../api'
import AvisoDePrevisao from '../componentes/AvisoDePrevisao.vue'
import BarraSuperior from '../componentes/BarraSuperior.vue'
import IconeMaterial from '../componentes/IconeMaterial.vue'
import type { NomeDoIcone } from '../componentes/icones'
import { botaoPerigo, botaoPrincipal, botaoSecundario, campo } from '../componentes/botoes'
import JanelaDeGasto from '../componentes/JanelaDeGasto.vue'
import JanelaModal from '../componentes/JanelaModal.vue'
import SeletorDeMes from '../componentes/SeletorDeMes.vue'
import TabelaDeLancamentos from '../componentes/TabelaDeLancamentos.vue'
import {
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

const paraExcluir = ref<Lancamento | null>(null)
const excluindo = ref(false)
const erroAoExcluir = ref('')

function pedirExclusao(lancamento: Lancamento) {
  erroAoExcluir.value = ''
  paraExcluir.value = lancamento
}

async function excluir() {
  if (!paraExcluir.value || excluindo.value) return
  excluindo.value = true
  erroAoExcluir.value = ''
  try {
    await sessao.pedirLogado(`/api/lancamentos/${paraExcluir.value.id}`, { metodo: 'DELETE' })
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
        :class="[botaoPrincipal, 'novo-gasto']"
        :disabled="!doMes"
        @click="emEdicao = null"
      >
        <IconeMaterial nome="add" class="!size-5" />
        Novo gasto
      </button>
    </template>
  </BarraSuperior>

  <div class="flex flex-col gap-6 p-8">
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
          <template v-if="doMes.previsao">Também não há contas fixas previstas. </template>
          Use "Novo gasto" para registrar o primeiro.
        </p>
      </section>

      <template v-else>
        <section class="flex flex-col gap-4 rounded-2xl border border-borda bg-white p-6">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div class="relative w-full max-w-md">
              <IconeMaterial
                nome="search"
                class="pointer-events-none absolute top-1/2 left-3 !size-5 -translate-y-1/2 text-texto-suave"
              />
              <input
                v-model="busca"
                type="search"
                aria-label="Buscar por descrição ou categoria"
                placeholder="Buscar por descrição ou categoria..."
                :class="[campo, '!bg-fundo-suave !pl-10']"
              />
            </div>
            <p class="resumo flex items-baseline gap-4" role="status">
              <span class="text-[13px] text-texto-suave">{{ oQueSoma }}</span>
              <span class="total-visivel font-titulo text-xl font-semibold tabular-nums">
                {{ formatarCentavos(totalVisivel) }}
              </span>
            </p>
          </div>
          <div class="flex flex-wrap gap-2" role="group" aria-label="Filtros">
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

        <TabelaDeLancamentos
          v-if="visiveis.length"
          :lancamentos="visiveis"
          :eu="eu"
          :membros="membros"
          :percentual-dono="doMes.percentualDono"
          @editar="emEdicao = $event"
          @excluir="pedirExclusao"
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

  <JanelaModal
    v-if="paraExcluir"
    titulo="Excluir gasto?"
    :ocupada="excluindo"
    @fechar="paraExcluir = null"
  >
    <p class="text-sm">
      {{ paraExcluir.descricao }}, {{ formatarCentavos(paraExcluir.valor) }}. Não é possível
      desfazer.
    </p>
    <p v-if="paraExcluir.contaFixa" class="mt-2 text-sm">
      A exclusão vale só para este mês: a conta fixa não recria este gasto.
    </p>
    <p
      v-if="erroAoExcluir"
      class="mt-3 rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro"
      role="alert"
    >
      {{ erroAoExcluir }}
    </p>
    <div class="mt-6 flex justify-end gap-3">
      <button
        type="button"
        :class="botaoSecundario"
        :disabled="excluindo"
        @click="paraExcluir = null"
      >
        Cancelar
      </button>
      <button
        type="button"
        :class="[botaoPerigo, 'confirmar-exclusao']"
        :disabled="excluindo"
        @click="excluir"
      >
        {{ excluindo ? 'Excluindo...' : 'Excluir' }}
      </button>
    </div>
  </JanelaModal>
</template>
