<script setup lang="ts">
import type { Pessoa } from '@financeiro/dominio'
import { computed, ref, watch } from 'vue'
import type { ErroDaApi } from '../api'
import { useDivisao } from '../lancamentos/divisao'
import { mensagemComCampos, mesesDepois, MESES, nomeDoMes } from '../lancamentos/textos'
import type {
  ContaFixa,
  DadosDaContaFixa,
  FormaPagamento,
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

/** Quanto o início pode ficar no passado, para não gerar anos de lançamentos sem querer. */
const MAXIMO_DE_MESES_ATRAS = 24

const props = defineProps<{
  /** Nulo para uma conta nova. */
  conta: ContaFixa | null
  mesAtual: string
  percentualDono: number
  eu: Pessoa
  membros: Membro[]
  opcoes: Opcoes
}>()
const emit = defineEmits<{ fechar: []; salva: []; desatualizada: [] }>()

const sessao = useSessao()
const original = props.conta

const valorTexto = ref(original ? paraCampo(original.valor) : '')
const descricao = ref(original?.descricao ?? '')
const categoria = ref(original?.categoria ?? '')
const dia = ref(original ? String(original.diaVencimento) : '')
const formaPagamento = ref<FormaPagamento>(original?.formaPagamento ?? 'pix')
const pagoPor = ref<Pessoa>(original?.pagoPor ?? props.eu)

const numeroDoMes = ref(props.mesAtual.slice(5))
const ano = ref(props.mesAtual.slice(0, 4))
const anos = Array.from({ length: 7 }, (_, i) => String(Number(props.mesAtual.slice(0, 4)) - 3 + i))
// O início de uma conta já cadastrada não muda por aqui
const mesInicio = computed(() => original?.mesInicio ?? `${ano.value}-${numeroDoMes.value}`)

const mesesAtras = computed(() => mesesDepois(mesInicio.value, props.mesAtual))
/** Um por mês, do início até o atual. */
const aCriar = computed(() => mesesAtras.value + 1)

const percentual = computed(() => props.percentualDono)
const { tipo, parteDono, parteOutra, divisao, previa } = useDivisao({
  inicial: original?.divisao,
  valorTexto,
  percentual,
  membros: () => props.membros,
})

const enviando = ref(false)
const erro = ref('')
const confirmando = ref(false)
watch(mesInicio, () => (confirmando.value = false))

function problema(valor: number | null) {
  if (!valor) return 'Informe um valor diferente de zero, no formato 1.234,56'
  if (!descricao.value.trim()) return 'Informe a descrição'
  if (!categoria.value) return 'Escolha a categoria'
  if (!/^([1-9]|[12]\d|3[01])$/.test(dia.value.trim())) {
    return 'Informe o dia do vencimento, de 1 a 31'
  }
  if (!original && mesesAtras.value > MAXIMO_DE_MESES_ATRAS) {
    return `O mês de início pode estar no máximo ${MAXIMO_DE_MESES_ATRAS} meses no passado`
  }
  return previa.value.erro ?? ''
}

async function salvar() {
  if (enviando.value) return
  const valor = lerReais(valorTexto.value)
  erro.value = problema(valor)
  if (erro.value || !valor || !divisao.value) {
    confirmando.value = false
    return
  }
  if (!original && mesesAtras.value > 0 && !confirmando.value) {
    confirmando.value = true
    return
  }

  const corpo: DadosDaContaFixa = {
    descricao: descricao.value.trim(),
    categoria: categoria.value,
    formaPagamento: formaPagamento.value,
    valor,
    pagoPor: pagoPor.value,
    divisao: divisao.value,
    diaVencimento: Number(dia.value),
    mesInicio: mesInicio.value,
  }
  enviando.value = true
  try {
    await sessao.pedirLogado(original ? `/api/contas-fixas/${original.id}` : '/api/contas-fixas', {
      metodo: original ? 'PUT' : 'POST',
      corpo,
    })
    emit('salva')
  } catch (falha) {
    const { status } = falha as ErroDaApi
    erro.value = mensagemComCampos(falha as ErroDaApi)
    confirmando.value = false
    if (status === 403 || status === 404) emit('desatualizada')
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <JanelaModal
    :titulo="conta ? 'Editar conta fixa' : 'Nova conta fixa'"
    subtitulo="Conta que se repete todo mês"
    icone="calendar_month"
    :ocupada="enviando"
    @fechar="emit('fechar')"
  >
    <form class="flex flex-col gap-5" novalidate @submit.prevent="salvar">
      <p v-if="conta" class="aviso rounded-xl bg-primaria-suave px-4 py-3 text-sm">
        As mudanças no cadastro valem para os próximos meses. Para ajustar o valor de um mês já
        lançado, edite o lançamento na tela Lançamentos.
      </p>

      <div v-show="!confirmando" class="flex flex-col gap-5">
        <CampoDeValor v-model="valorTexto" rotulo="Valor por mês" />

        <div class="grid grid-cols-1 gap-3 md:grid-cols-[4fr_2.4fr_2fr]">
          <label :class="rotulo">
            Descrição
            <input id="descricao" v-model="descricao" maxlength="200" :class="campo" />
          </label>
          <label :class="rotulo">
            Categoria
            <select id="categoria" v-model="categoria" :class="campo">
              <option value="" disabled>Escolha</option>
              <option v-for="nome in opcoes.categorias" :key="nome" :value="nome">{{ nome }}</option>
            </select>
          </label>
          <label :class="rotulo">
            Dia do vencimento
            <input id="dia" v-model="dia" inputmode="numeric" maxlength="2" :class="campo" />
          </label>
        </div>
        <p class="-mt-3 text-[13px] text-texto-suave">
          Em meses mais curtos, vale o último dia do mês.
        </p>

        <p v-if="conta" class="text-sm">
          <span class="font-semibold">Começa em:</span> {{ nomeDoMes(conta.mesInicio) }}
        </p>
        <fieldset v-else>
          <legend class="mb-1 text-xs font-semibold text-texto-suave">Mês de início</legend>
          <div class="flex gap-2">
            <select id="mes" v-model="numeroDoMes" aria-label="Mês de início" :class="campo">
              <option v-for="(nome, i) in MESES" :key="nome" :value="String(i + 1).padStart(2, '0')">
                {{ nome }}
              </option>
            </select>
            <select id="ano" v-model="ano" aria-label="Ano de início" :class="campo">
              <option v-for="opcaoDeAno in anos" :key="opcaoDeAno">{{ opcaoDeAno }}</option>
            </select>
          </div>
        </fieldset>

        <CamposDoPagamento
          v-model:pago-por="pagoPor"
          v-model:forma-pagamento="formaPagamento"
          v-model:tipo="tipo"
          v-model:parte-dono="parteDono"
          v-model:parte-outra="parteOutra"
          titulo-do-pagador="Quem paga"
          :eu="eu"
          :membros="membros"
          :opcoes="opcoes"
          :percentual="percentualDono"
          :previa="previa"
        >
          <template #acoes>ou desativar</template>
        </CamposDoPagamento>
      </div>

      <div
        v-if="confirmando"
        class="confirmacao rounded-xl border border-borda bg-fundo-suave p-4 text-sm"
        role="alert"
      >
        <p class="font-semibold">
          Serão criados {{ aCriar }} lançamentos de {{ descricao.trim() }}, de
          {{ nomeDoMes(mesInicio) }} a {{ nomeDoMes(mesAtual) }}.
        </p>
        <p class="mt-1">Confira o mês de início antes de confirmar.</p>
      </div>

      <div :class="[rodapeDaJanela, 'flex flex-col gap-5']">
        <p v-if="erro" class="rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro" role="alert">
          {{ erro }}
        </p>

        <div :class="[botoesDaJanela, 'border-t border-borda pt-4']">
          <button
            v-if="confirmando"
            type="button"
            :class="[botaoSecundario, 'voltar']"
            :disabled="enviando"
            @click="confirmando = false"
          >
            Voltar
          </button>
          <button
            v-else
            type="button"
            :class="botaoSecundario"
            :disabled="enviando"
            @click="emit('fechar')"
          >
            Cancelar
          </button>
          <button type="submit" :class="botaoPrincipal" :disabled="enviando">
            <IconeMaterial nome="check" />
            {{ enviando ? 'Salvando...' : confirmando ? 'Confirmar e criar' : 'Salvar' }}
          </button>
        </div>
      </div>
    </form>
  </JanelaModal>
</template>
