<script setup lang="ts">
import type { Pessoa } from '@financeiro/dominio'
import { computed, ref, watch } from 'vue'
import { ErroDaApi } from '../api'
import { useDivisao } from '../lancamentos/divisao'
import { hoje, mensagemComCampos, MESES } from '../lancamentos/textos'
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
import {
  botaoPrincipal,
  botaoSecundario,
  botoesDaJanela,
  campo,
  rodapeDaJanela,
  rotulo,
} from './botoes'
import CampoDeValor from './CampoDeValor.vue'
import CamposDoPagamento from './CamposDoPagamento.vue'
import IconeMaterial from './IconeMaterial.vue'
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

const valorTexto = ref(original ? paraCampo(original.valor) : '')
const descricao = ref(original?.descricao ?? '')
const data = ref(
  original?.data ?? (hoje().startsWith(props.mesAberto) ? hoje() : `${props.mesAberto}-01`),
)
const categoria = ref(original?.categoria ?? '')
const formaPagamento = ref<FormaPagamento>(original?.formaPagamento ?? 'cartao')
const pagoPor = ref<Pessoa>(original?.pagoPor ?? props.eu)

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

const { tipo, parteDono, parteOutra, divisao, previa } = useDivisao({
  inicial: original?.divisao,
  valorTexto,
  percentual,
  semPercentual: () => erroDoPercentual.value || 'Buscando o percentual do mês...',
  membros: () => props.membros,
})

const enviando = ref(false)
const erro = ref('')

function problema(valor: number | null) {
  if (!valor) return 'Informe um valor diferente de zero, no formato 1.234,56'
  if (!descricao.value.trim()) return 'Informe a descrição'
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(data.value)) return 'Informe a data'
  if (!categoria.value) return 'Escolha a categoria'
  if (original?.contaFixa && mes.value !== original.mes) {
    return 'Lançamento de conta fixa não muda de mês. Dá para mudar o dia, o valor e o restante.'
  }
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
    const { status } = falha as ErroDaApi
    erro.value = mensagemComCampos(falha as ErroDaApi)
    if (status === 403 || status === 404) emit('desatualizado')
  } finally {
    enviando.value = false
  }
}

</script>

<template>
  <JanelaModal
    :titulo="lancamento ? 'Editar gasto' : 'Novo gasto'"
    subtitulo="Lançamento rápido para a casa ou pessoal"
    icone="add_card"
    :ocupada="enviando"
    @fechar="emit('fechar')"
  >
    <form class="flex flex-col gap-5" novalidate @submit.prevent="salvar">
      <p v-if="lancamento?.contaFixa" class="text-[13px] text-texto-suave">
        Gerado por uma conta fixa. O ajuste feito aqui vale só para este mês.
      </p>

      <CampoDeValor v-model="valorTexto" rotulo="Valor do gasto" />

      <div class="grid grid-cols-1 gap-3 md:grid-cols-[4fr_2fr_2.4fr]">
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

      <div class="-my-2 flex flex-col gap-2">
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

      <CamposDoPagamento
        v-model:pago-por="pagoPor"
        v-model:forma-pagamento="formaPagamento"
        v-model:tipo="tipo"
        v-model:parte-dono="parteDono"
        v-model:parte-outra="parteOutra"
        titulo-do-pagador="Quem pagou"
        :eu="eu"
        :membros="membros"
        :opcoes="opcoes"
        :percentual="percentual"
        :previa="previa"
      />

      <div :class="[rodapeDaJanela, 'flex flex-col gap-5']">
        <p v-if="erro" class="rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro" role="alert">
          {{ erro }}
        </p>

        <div :class="[botoesDaJanela, 'border-t border-borda pt-4']">
          <button type="button" :class="botaoSecundario" :disabled="enviando" @click="emit('fechar')">
            Cancelar
          </button>
          <button type="submit" :class="botaoPrincipal" :disabled="enviando">
            <IconeMaterial nome="check" />
            {{ enviando ? 'Salvando...' : 'Salvar' }}
          </button>
        </div>
      </div>
    </form>
  </JanelaModal>
</template>
