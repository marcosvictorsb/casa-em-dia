<script setup lang="ts">
import { formatarCentavos, totalDasPartes } from '@financeiro/dominio'
import { computed, onMounted, ref } from 'vue'
import type { ErroDaApi } from '../api'
import { CORES_DA_PESSOA } from '../componentes/aparencia'
import BarraSuperior from '../componentes/BarraSuperior.vue'
import IconeMaterial from '../componentes/IconeMaterial.vue'
import {
  botaoPerigo,
  botaoPrincipal,
  botaoSecundario,
  botoesDaJanela,
  rodapeDaJanela,
} from '../componentes/botoes'
import JanelaDeContaFixa from '../componentes/JanelaDeContaFixa.vue'
import JanelaModal from '../componentes/JanelaModal.vue'
import TabelaDeContasFixas from '../componentes/TabelaDeContasFixas.vue'
import {
  nomeDe,
  nomeDoMes,
  outraPessoa,
  percentuaisDe,
  tituloDoMes,
} from '../lancamentos/textos'
import type { ContaFixa, ContasFixas, Membro, Opcoes } from '../lancamentos/tipos'
import { useCasa } from '../stores/casa'
import { useSessao } from '../stores/sessao'

const sessao = useSessao()
const casa = useCasa()
// Depois de um 401 a tela ainda existe por um instante, sem usuário
const eu = computed(() => sessao.usuario?.pessoa ?? 'dono')

// Os dados ficam só nesta tela: ao sair, são descartados com ela
const membros = ref<Membro[]>([])
const opcoes = ref<Opcoes | null>(null)
const dados = ref<ContasFixas | null>(null)
const erro = ref('')
let ultimoPedido = 0

async function carregar() {
  const pedido = ++ultimoPedido
  erro.value = ''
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
    const resposta = await sessao.pedirLogado<ContasFixas>('/api/contas-fixas')
    if (!(await sessao.conferir())) return
    if (pedido !== ultimoPedido) return
    dados.value = resposta
    casa.percentualDono = resposta.percentualDono
  } catch (falha) {
    if (pedido !== ultimoPedido) return
    dados.value = null
    erro.value = (falha as Error).message
  }
}

onMounted(carregar)

/** Contas visíveis que entram no mês: ativas e já iniciadas. */
const doMes = computed(
  () => dados.value?.contas.filter((c) => c.ativa && c.mesInicio <= dados.value!.mes) ?? [],
)
const noMes = computed(() => doMes.value.length)
const partes = computed(() => totalDasPartes(doMes.value, dados.value?.percentualDono ?? 0))

/** `undefined`: janela fechada. `null`: conta nova. */
const emEdicao = ref<ContaFixa | null>()

function salva() {
  emEdicao.value = undefined
  carregar()
}

const mudarSituacao = (conta: ContaFixa, ativa: boolean) =>
  sessao.pedirLogado(`/api/contas-fixas/${conta.id}/ativa`, { metodo: 'PUT', corpo: { ativa } })

const paraDesativar = ref<ContaFixa | null>(null)
const desativando = ref(false)
const erroAoDesativar = ref('')

function pedirDesativacao(conta: ContaFixa) {
  erroAoDesativar.value = ''
  paraDesativar.value = conta
}

async function desativar() {
  if (!paraDesativar.value || desativando.value) return
  desativando.value = true
  erroAoDesativar.value = ''
  try {
    await mudarSituacao(paraDesativar.value, false)
    paraDesativar.value = null
    await carregar()
  } catch (falha) {
    const { message, status } = falha as ErroDaApi
    erroAoDesativar.value = message
    if (status === 403 || status === 404) await carregar()
  } finally {
    desativando.value = false
  }
}

const reativando = ref<number | null>(null)
const erroAoReativar = ref('')

async function reativar(conta: ContaFixa) {
  if (reativando.value !== null) return
  reativando.value = conta.id
  erroAoReativar.value = ''
  try {
    await mudarSituacao(conta, true)
    await carregar()
  } catch (falha) {
    const { message, status } = falha as ErroDaApi
    erroAoReativar.value = message
    if (status === 403 || status === 404) await carregar()
  } finally {
    reativando.value = null
  }
}
</script>

<template>
  <BarraSuperior titulo="Contas fixas">
    <!-- A API só traz o mês atual: aqui não há o que escolher -->
    <p
      v-if="dados"
      class="rounded-xl border border-borda bg-fundo-suave px-4 py-2 text-sm font-semibold"
    >
      {{ tituloDoMes(dados.mes) }}
    </p>
  </BarraSuperior>

  <div class="flex flex-col gap-4 p-4 md:gap-6 md:p-8">
    <section v-if="erro" class="rounded-2xl bg-erro-suave p-6 text-erro">
      <p class="mb-3 text-sm" role="alert">{{ erro }}</p>
      <button type="button" :class="[botaoSecundario, 'tentar']" @click="carregar">
        Tentar novamente
      </button>
    </section>

    <p v-else-if="!dados || !opcoes" class="p-10 text-center text-texto-suave" role="status">
      Carregando contas fixas...
    </p>

    <template v-else>
      <div v-if="dados.contas.length" class="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-4 lg:gap-6">
        <section class="total rounded-2xl border border-borda bg-white p-4 lg:p-6">
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-sans font-semibold text-texto-suave">Total mensal fixo</h2>
            <IconeMaterial nome="calendar_month" class="!size-5 text-primaria" />
          </div>
          <p class="my-2 font-titulo text-3xl font-bold tabular-nums lg:text-4xl">
            {{ formatarCentavos(dados.totais.valor) }}
          </p>
          <p class="text-[13px] text-texto-suave">
            {{ noMes }} {{ noMes === 1 ? 'conta' : 'contas' }} em {{ nomeDoMes(dados.mes) }}, só as
            que você vê
          </p>
        </section>
        <section
          v-for="pessoa in ['dono', 'outra'] as const"
          :key="pessoa"
          class="rounded-2xl border border-borda bg-white p-4 lg:p-6"
          :class="pessoa === eu ? 'minha' : 'da-outra'"
        >
          <div class="flex items-center justify-between gap-2 max-lg:flex-wrap">
            <h2 class="font-sans font-semibold text-texto-suave">
              {{ pessoa === eu ? 'Minha parte' : `Parte de ${nomeDe(membros, outraPessoa(eu))}` }}
            </h2>
            <span
              class="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap"
              :class="CORES_DA_PESSOA[pessoa]"
            >
              <IconeMaterial nome="person" class="!size-3.5" />
              {{ nomeDe(membros, pessoa) }} · {{ percentuaisDe(dados.percentualDono)[pessoa] }}%
            </span>
          </div>
          <p class="my-2 font-titulo text-3xl font-bold tabular-nums lg:text-4xl">
            {{ formatarCentavos(pessoa === eu ? dados.totais.minhaParte : partes[pessoa]) }}
          </p>
          <p class="text-[13px] text-texto-suave">Nas contas que você vê, sem ajustes do mês</p>
        </section>
      </div>

      <p
        v-if="erroAoReativar"
        class="rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro"
        role="alert"
      >
        {{ erroAoReativar }}
      </p>

      <section
        class="flex flex-col gap-4 rounded-2xl border-borda md:border md:bg-white md:p-4 lg:p-6"
      >
        <div class="flex items-center justify-between gap-6 max-md:flex-col max-md:items-stretch max-md:gap-3">
          <div>
            <h2 class="text-xl font-semibold">Contas cadastradas</h2>
            <p class="aviso mt-1 text-[13px] text-texto-suave">
              Editar o cadastro vale para os próximos meses. Para ajustar o valor de um mês (a luz,
              por exemplo), edite o lançamento em
              <RouterLink to="/lancamentos" class="font-semibold text-primaria underline">
                Lançamentos</RouterLink
              >.
            </p>
          </div>
          <button
            type="button"
            :class="[botaoPrincipal, 'nova-conta shrink-0']"
            @click="emEdicao = null"
          >
            <IconeMaterial nome="add" class="!size-5" />
            Nova conta fixa
          </button>
        </div>

        <div v-if="dados.contas.length === 0" class="border-t border-borda py-10 text-center">
          <p class="font-semibold">Nenhuma conta fixa cadastrada</p>
          <p class="mt-1 text-sm text-texto-suave">
            Use "Nova conta fixa" para as contas que se repetem todo mês, como aluguel e internet.
          </p>
        </div>
        <TabelaDeContasFixas
          v-else
          :contas="dados.contas"
          :mes-atual="dados.mes"
          :eu="eu"
          :membros="membros"
          :percentual-dono="dados.percentualDono"
          :reativando="reativando"
          @editar="emEdicao = $event"
          @desativar="pedirDesativacao"
          @reativar="reativar"
        />
      </section>
    </template>
  </div>

  <JanelaDeContaFixa
    v-if="emEdicao !== undefined && opcoes && dados"
    :conta="emEdicao"
    :mes-atual="dados.mes"
    :percentual-dono="dados.percentualDono"
    :eu="eu"
    :membros="membros"
    :opcoes="opcoes"
    @fechar="emEdicao = undefined"
    @salva="salva"
    @desatualizada="carregar"
  />

  <JanelaModal
    v-if="paraDesativar"
    titulo="Desativar conta fixa?"
    :ocupada="desativando"
    @fechar="paraDesativar = null"
  >
    <p class="text-sm">
      {{ paraDesativar.descricao }}, {{ formatarCentavos(paraDesativar.valor) }}. Os lançamentos já
      criados continuam e nenhum novo será gerado. Você pode reativar depois.
    </p>
    <p
      v-if="erroAoDesativar"
      class="mt-3 rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro"
      role="alert"
    >
      {{ erroAoDesativar }}
    </p>
    <div :class="rodapeDaJanela">
      <div :class="[botoesDaJanela, 'mt-6']">
      <button
        type="button"
        :class="botaoSecundario"
        :disabled="desativando"
        @click="paraDesativar = null"
      >
        Cancelar
      </button>
      <button
        type="button"
        :class="[botaoPerigo, 'confirmar-desativacao']"
        :disabled="desativando"
        @click="desativar"
      >
        {{ desativando ? 'Desativando...' : 'Desativar' }}
      </button>
      </div>
    </div>
  </JanelaModal>
</template>
