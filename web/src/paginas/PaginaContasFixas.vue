<script setup lang="ts">
import { formatarCentavos } from '@financeiro/dominio'
import { computed, onMounted, ref } from 'vue'
import type { ErroDaApi } from '../api'
import { botaoPerigo, botaoPrincipal, botaoSecundario } from '../componentes/botoes'
import JanelaDeContaFixa from '../componentes/JanelaDeContaFixa.vue'
import JanelaModal from '../componentes/JanelaModal.vue'
import TabelaDeContasFixas from '../componentes/TabelaDeContasFixas.vue'
import { nomeDoMes } from '../lancamentos/textos'
import type { ContaFixa, ContasFixas, Membro, Opcoes } from '../lancamentos/tipos'
import { useSessao } from '../stores/sessao'

const sessao = useSessao()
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
      opcoes.value = lidas
    }
    const resposta = await sessao.pedirLogado<ContasFixas>('/api/contas-fixas')
    if (pedido === ultimoPedido) dados.value = resposta
  } catch (falha) {
    if (pedido !== ultimoPedido) return
    dados.value = null
    erro.value = (falha as Error).message
  }
}

onMounted(carregar)

const noMes = computed(
  () => dados.value?.contas.filter((c) => c.ativa && c.mesInicio <= dados.value!.mes).length ?? 0,
)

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
  <header class="mb-6 flex flex-wrap items-center gap-4">
    <h1 class="text-2xl font-bold">Contas fixas</h1>
    <button
      type="button"
      :class="[botaoPrincipal, 'nova-conta ml-auto']"
      :disabled="!dados"
      @click="emEdicao = null"
    >
      + Nova conta fixa
    </button>
  </header>

  <section v-if="erro" class="rounded-2xl bg-erro-suave p-6 text-erro">
    <p class="mb-3 text-sm" role="alert">{{ erro }}</p>
    <button type="button" :class="[botaoSecundario, 'tentar']" @click="carregar">
      Tentar novamente
    </button>
  </section>

  <p v-else-if="!dados || !opcoes" class="p-10 text-center text-texto-suave" role="status">
    Carregando contas fixas...
  </p>

  <section
    v-else-if="dados.contas.length === 0"
    class="rounded-2xl border border-borda bg-white p-10 text-center"
  >
    <p class="font-semibold">Nenhuma conta fixa cadastrada</p>
    <p class="mt-1 text-sm text-texto-suave">
      Use "Nova conta fixa" para as contas que se repetem todo mês, como aluguel e internet.
    </p>
  </section>

  <template v-else>
    <div class="mb-4 grid grid-cols-2 gap-4">
      <section class="total rounded-2xl border border-borda bg-white p-6">
        <h2 class="text-sm font-semibold text-texto-suave">Total mensal fixo</h2>
        <p class="my-1 text-3xl font-bold tabular-nums">
          {{ formatarCentavos(dados.totais.valor) }}
        </p>
        <p class="text-[13px] text-texto-suave">
          {{ noMes }} {{ noMes === 1 ? 'conta' : 'contas' }} em {{ nomeDoMes(dados.mes) }}
        </p>
      </section>
      <section class="minha rounded-2xl border border-borda bg-white p-6">
        <h2 class="text-sm font-semibold text-texto-suave">Minha parte</h2>
        <p class="my-1 text-3xl font-bold tabular-nums">
          {{ formatarCentavos(dados.totais.minhaParte) }}
        </p>
        <p class="text-[13px] text-texto-suave">Pelo cadastro das contas ativas, sem ajustes do mês</p>
      </section>
    </div>

    <p class="aviso mb-4 text-sm text-texto-suave">
      Editar o cadastro vale para os próximos meses. Para ajustar o valor de um mês (a luz, por
      exemplo), edite o lançamento em
      <RouterLink to="/" class="font-semibold text-primaria underline">Lançamentos</RouterLink>.
    </p>

    <p
      v-if="erroAoReativar"
      class="mb-4 rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro"
      role="alert"
    >
      {{ erroAoReativar }}
    </p>

    <TabelaDeContasFixas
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
  </template>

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
    <div class="mt-6 flex justify-end gap-3">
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
  </JanelaModal>
</template>
