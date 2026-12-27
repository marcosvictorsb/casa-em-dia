<script setup lang="ts">
import { dividir, formatarCentavos, type Divisao, type Pessoa } from '@financeiro/dominio'
import { computed, ref, watch } from 'vue'
import { ErroDaApi } from '../api'
import {
  FORMAS,
  hoje,
  MESES,
  nomeDe,
  outraPessoa,
  rotuloDoPercentual,
  tipoSoDe,
} from '../lancamentos/textos'
import type {
  DadosDoLancamento,
  FormaPagamento,
  Lancamento,
  LancamentosDoMes,
  Membro,
  Opcoes,
} from '../lancamentos/tipos'
import { lerReais, paraCampo } from '../lancamentos/valores'
import { useSessao } from '../stores/sessao'
import { botaoPrincipal, botaoSecundario, campo } from './botoes'
import JanelaModal from './JanelaModal.vue'

const props = defineProps<{
  /** Nulo para um gasto novo. */
  lancamento: Lancamento | null
  mesAberto: string
  percentualAberto: number
  eu: Pessoa
  membros: Membro[]
  opcoes: Opcoes
}>()
const emit = defineEmits<{ fechar: []; salvo: [Lancamento]; desatualizado: [] }>()

const sessao = useSessao()
const original = props.lancamento
const personalizado = original?.divisao.tipo === 'personalizado' ? original.divisao : null

const valorTexto = ref(original ? paraCampo(original.valor) : '')
const descricao = ref(original?.descricao ?? '')
const data = ref(
  original?.data ?? (hoje().startsWith(props.mesAberto) ? hoje() : `${props.mesAberto}-01`),
)
const categoria = ref(original?.categoria ?? '')
const formaPagamento = ref<FormaPagamento>(original?.formaPagamento ?? 'cartao')
const pagoPor = ref<Pessoa>(original?.pagoPor ?? props.eu)
const tipo = ref<Divisao['tipo']>(original?.divisao.tipo ?? 'proporcional')
const parteDono = ref(personalizado ? paraCampo(personalizado.parteDono) : '')
const parteOutra = ref(personalizado ? paraCampo(personalizado.parteOutra) : '')

const outroMes = ref(!!original && original.mes !== original.data.slice(0, 7))
const mesInicial = original?.mes ?? props.mesAberto
const numeroDoMes = ref(mesInicial.slice(5))
const ano = ref(mesInicial.slice(0, 4))
const anos = Array.from({ length: 7 }, (_, i) => String(Number(mesInicial.slice(0, 4)) - 3 + i))

const mes = computed(() =>
  outroMes.value ? `${ano.value}-${numeroDoMes.value}` : data.value.slice(0, 7),
)

// O percentual é o do mês de referência, que pode não ser o mês aberto
const percentual = ref<number | null>(null)
const erroDoPercentual = ref('')
watch(
  mes,
  async (pedido) => {
    erroDoPercentual.value = ''
    percentual.value = pedido === props.mesAberto ? props.percentualAberto : null
    if (percentual.value !== null || !/^20\d{2}-\d{2}$/.test(pedido)) return
    try {
      const resposta = await sessao.pedirLogado<LancamentosDoMes>(`/api/lancamentos?mes=${pedido}`)
      if (mes.value === pedido) percentual.value = resposta.percentualDono
    } catch (erro) {
      if (mes.value === pedido) erroDoPercentual.value = (erro as Error).message
    }
  },
  { immediate: true },
)

const opcoesDeDivisao = computed(() => [
  {
    tipo: 'proporcional' as const,
    rotulo:
      percentual.value === null
        ? 'Proporcional'
        : `Proporcional (${rotuloDoPercentual(percentual.value)})`,
  },
  { tipo: 'meio' as const, rotulo: '50/50' },
  { tipo: tipoSoDe(props.eu), rotulo: 'Só meu' },
  {
    tipo: tipoSoDe(outraPessoa(props.eu)),
    rotulo: `Só de ${nomeDe(props.membros, outraPessoa(props.eu))}`,
  },
  { tipo: 'personalizado' as const, rotulo: 'Personalizado' },
])

/** Parte em branco vale zero. */
const lerParte = (texto: string) => (texto.trim() ? lerReais(texto) : 0)

const divisao = computed<Divisao | null>(() => {
  if (tipo.value !== 'personalizado') return { tipo: tipo.value }
  const dono = lerParte(parteDono.value)
  const outra = lerParte(parteOutra.value)
  if (dono === null || outra === null) return null
  return { tipo: 'personalizado', parteDono: dono, parteOutra: outra }
})

const previa = computed(() => {
  const valor = lerReais(valorTexto.value)
  if (!valor) return { texto: 'Informe o valor para ver a divisão' }
  if (!divisao.value) return { erro: 'Confira as partes. Use o formato 1.234,56' }
  if (tipo.value === 'proporcional' && percentual.value === null) {
    return { texto: erroDoPercentual.value || 'Buscando o percentual do mês...' }
  }
  try {
    const partes = dividir(valor, divisao.value, percentual.value ?? 0)
    return {
      texto: (['dono', 'outra'] as const)
        .map((pessoa) => `${nomeDe(props.membros, pessoa)} ${formatarCentavos(partes[pessoa])}`)
        .join(', '),
    }
  } catch (erro) {
    return { erro: (erro as Error).message }
  }
})

const enviando = ref(false)
const erro = ref('')

const NOMES_DOS_CAMPOS: Record<string, string> = {
  data: 'data',
  mes: 'mês de referência',
  descricao: 'descrição',
  categoria: 'categoria',
  formaPagamento: 'forma de pagamento',
  valor: 'valor',
  pagoPor: 'quem pagou',
  divisao: 'divisão',
}

function problema(valor: number | null) {
  if (!valor) return 'Informe um valor diferente de zero, no formato 1.234,56'
  if (!descricao.value.trim()) return 'Informe a descrição'
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(data.value)) return 'Informe a data'
  if (!categoria.value) return 'Escolha a categoria'
  return previa.value.erro ?? ''
}

async function salvar() {
  if (enviando.value) return
  const valor = lerReais(valorTexto.value)
  erro.value = problema(valor)
  if (erro.value || !valor || !divisao.value) return

  const corpo: DadosDoLancamento = {
    data: data.value,
    mes: mes.value,
    descricao: descricao.value.trim(),
    categoria: categoria.value,
    formaPagamento: formaPagamento.value,
    valor,
    pagoPor: pagoPor.value,
    divisao: divisao.value,
  }
  enviando.value = true
  try {
    const salvo = await sessao.pedirLogado<Lancamento>(
      original ? `/api/lancamentos/${original.id}` : '/api/lancamentos',
      { metodo: original ? 'PUT' : 'POST', corpo },
    )
    emit('salvo', salvo)
  } catch (falha) {
    const { message, status, campos } = falha as ErroDaApi
    const nomes = campos?.map((nome) => NOMES_DOS_CAMPOS[nome.split('.')[0]!] ?? nome) ?? []
    erro.value = nomes.length ? `${message} (${[...new Set(nomes)].join(', ')})` : message
    if (status === 403 || status === 404) emit('desatualizado')
  } finally {
    enviando.value = false
  }
}

const rotulo = 'flex flex-col gap-1 text-sm font-semibold'
const opcao =
  'flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-borda px-4 text-sm font-semibold has-checked:border-primaria has-checked:bg-primaria-suave has-focus-visible:outline-2 has-focus-visible:outline-primaria'
</script>

<template>
  <JanelaModal
    :titulo="lancamento ? 'Editar gasto' : 'Novo gasto'"
    :ocupada="enviando"
    @fechar="emit('fechar')"
  >
    <form class="flex flex-col gap-5" novalidate @submit.prevent="salvar">
      <label :class="rotulo">
        Valor do gasto (R$)
        <input
          id="valor"
          v-model="valorTexto"
          inputmode="decimal"
          autocomplete="off"
          placeholder="0,00"
          autofocus
          :class="[campo, 'text-3xl font-bold tabular-nums']"
        />
      </label>

      <div class="grid grid-cols-[2fr_1fr_1fr] gap-3">
        <label :class="rotulo">
          Descrição
          <input id="descricao" v-model="descricao" maxlength="200" :class="campo" />
        </label>
        <label :class="rotulo">
          Data
          <input id="data" v-model="data" type="date" :class="campo" />
        </label>
        <label :class="rotulo">
          Categoria
          <select id="categoria" v-model="categoria" :class="campo">
            <option value="" disabled>Escolha</option>
            <option v-for="nome in opcoes.categorias" :key="nome" :value="nome">{{ nome }}</option>
          </select>
        </label>
      </div>

      <div class="flex flex-col gap-2">
        <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input id="outro-mes" v-model="outroMes" type="checkbox" class="size-4" />
          Contar em outro mês (mês de referência)
        </label>
        <div v-if="outroMes" class="flex gap-2">
          <select id="mes" v-model="numeroDoMes" aria-label="Mês de referência" :class="campo">
            <option v-for="(nome, i) in MESES" :key="nome" :value="String(i + 1).padStart(2, '0')">
              {{ nome }}
            </option>
          </select>
          <select id="ano" v-model="ano" aria-label="Ano de referência" :class="campo">
            <option v-for="opcaoDeAno in anos" :key="opcaoDeAno">{{ opcaoDeAno }}</option>
          </select>
        </div>
      </div>

      <fieldset>
        <legend class="mb-1 text-sm font-semibold">Quem pagou</legend>
        <div class="flex gap-2">
          <label v-for="membro in membros" :key="membro.pessoa" :class="opcao">
            <input v-model="pagoPor" type="radio" name="pagoPor" :value="membro.pessoa" />
            {{ membro.nome }}
          </label>
        </div>
        <p v-if="pagoPor !== eu" class="mt-1 text-[13px] text-texto-suave">
          Depois de salvar, só {{ nomeDe(membros, pagoPor) }} poderá editar ou excluir.
        </p>
      </fieldset>

      <fieldset>
        <legend class="mb-1 text-sm font-semibold">Forma de pagamento</legend>
        <div class="flex flex-wrap gap-2">
          <label v-for="forma in opcoes.formasPagamento" :key="forma" :class="opcao">
            <input v-model="formaPagamento" type="radio" name="forma" :value="forma" />
            {{ FORMAS[forma] }}
          </label>
        </div>
      </fieldset>

      <fieldset class="flex flex-col gap-2">
        <legend class="mb-1 text-sm font-semibold">Como dividir</legend>
        <div class="flex flex-wrap gap-2">
          <label v-for="item in opcoesDeDivisao" :key="item.tipo" :class="opcao">
            <input v-model="tipo" type="radio" name="divisao" :value="item.tipo" />
            {{ item.rotulo }}
          </label>
        </div>
        <div v-if="tipo === 'personalizado'" class="grid grid-cols-2 gap-3">
          <label :class="rotulo">
            Parte de {{ nomeDe(membros, 'dono') }} (R$)
            <input id="parte-dono" v-model="parteDono" inputmode="decimal" :class="campo" />
          </label>
          <label :class="rotulo">
            Parte de {{ nomeDe(membros, 'outra') }} (R$)
            <input id="parte-outra" v-model="parteOutra" inputmode="decimal" :class="campo" />
          </label>
        </div>
        <p
          class="previa rounded-xl bg-primaria-suave px-4 py-3 text-sm font-semibold"
          aria-live="polite"
        >
          Prévia: {{ previa.erro ?? previa.texto }}
        </p>
      </fieldset>

      <p v-if="erro" class="rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro" role="alert">
        {{ erro }}
      </p>

      <div class="flex justify-end gap-3 border-t border-borda pt-4">
        <button type="button" :class="botaoSecundario" :disabled="enviando" @click="emit('fechar')">
          Cancelar
        </button>
        <button type="submit" :class="botaoPrincipal" :disabled="enviando">
          {{ enviando ? 'Salvando...' : 'Salvar' }}
        </button>
      </div>
    </form>
  </JanelaModal>
</template>
