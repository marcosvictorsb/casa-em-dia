<script setup lang="ts">
import { formatarCentavos, totalDosValores } from '@financeiro/dominio'
import { computed, ref } from 'vue'
import type { ErroDaApi } from '../api'
import { mensagemComCampos, nomeDoMes } from '../lancamentos/textos'
import type { Reserva } from '../lancamentos/tipos'
import { lerReais, paraCampo } from '../lancamentos/valores'
import { useSessao } from '../stores/sessao'
import { botaoPrincipal, botaoSecundario, campo, rotulo } from './botoes'
import IconeMaterial from './IconeMaterial.vue'
import JanelaDeConfirmacao from './JanelaDeConfirmacao.vue'
import SeloPrivado from './SeloPrivado.vue'

const props = defineProps<{ mes: string; reservas: Reserva[] }>()
const emit = defineEmits<{ mudou: [] }>()

const sessao = useSessao()
const total = computed(() =>
  totalDosValores(props.reservas.map(({ valorCentavos }) => ({ valor: valorCentavos }))),
)

/** Reserva em edição. Nulo: o formulário cria uma nova. */
const editando = ref<number | null>(null)
const descricao = ref('')
const valor = ref('')
const enviando = ref(false)
const erro = ref('')

function limpar() {
  editando.value = null
  descricao.value = ''
  valor.value = ''
  erro.value = ''
}

function editar(reserva: Reserva) {
  editando.value = reserva.id
  descricao.value = reserva.descricao
  valor.value = paraCampo(reserva.valorCentavos)
  erro.value = ''
}

async function salvar() {
  if (enviando.value) return
  const valorCentavos = lerReais(valor.value)
  erro.value = ''
  if (!descricao.value.trim()) erro.value = 'Informe a descrição'
  else if (!valorCentavos || valorCentavos < 0) {
    erro.value = 'Informe um valor maior que zero, no formato 1.234,56'
  }
  if (erro.value) return

  enviando.value = true
  try {
    await sessao.pedirLogado(
      editando.value === null ? '/api/reservas' : `/api/reservas/${editando.value}`,
      {
        metodo: editando.value === null ? 'POST' : 'PUT',
        corpo: { mes: props.mes, descricao: descricao.value.trim(), valorCentavos },
      },
    )
    limpar()
    emit('mudou')
  } catch (falha) {
    erro.value = mensagemComCampos(falha as ErroDaApi)
    if ((falha as ErroDaApi).status === 404) {
      editando.value = null
      emit('mudou')
    }
  } finally {
    enviando.value = false
  }
}

const paraExcluir = ref<Reserva | null>(null)
const excluir = () =>
  sessao.pedirLogado(`/api/reservas/${paraExcluir.value!.id}`, { metodo: 'DELETE' })

function excluida() {
  if (paraExcluir.value?.id === editando.value) limpar()
  paraExcluir.value = null
  emit('mudou')
}
</script>

<template>
  <section class="reservas rounded-2xl border border-borda bg-white p-4 md:p-6">
    <div class="flex flex-wrap items-center gap-2">
      <h2 class="text-xl font-semibold">Minhas reservas</h2>
      <SeloPrivado />
      <p class="ml-auto font-titulo text-xl font-semibold tabular-nums">
        {{ formatarCentavos(total) }}
      </p>
    </div>
    <p class="mt-1 mb-4 text-[13px] text-texto-suave">
      Valores separados em {{ nomeDoMes(mes) }}, descontados da sua sobra.
    </p>

    <p v-if="!reservas.length" class="py-4 text-sm text-texto-suave">
      Nenhuma reserva neste mês.
    </p>
    <ul v-else class="mb-4 divide-y divide-borda">
      <li v-for="reserva in reservas" :key="reserva.id" class="flex items-center gap-4 py-2 text-sm max-md:flex-wrap max-md:gap-2">
        <span class="min-w-0 flex-1 break-words max-md:basis-full">{{ reserva.descricao }}</span>
        <span class="font-semibold tabular-nums max-md:mr-auto">
          {{ formatarCentavos(reserva.valorCentavos) }}
        </span>
        <button
          type="button"
          :class="botaoSecundario"
          :aria-label="`Editar ${reserva.descricao}`"
          @click="editar(reserva)"
        >
          <IconeMaterial nome="edit" />
        </button>
        <button
          type="button"
          :class="botaoSecundario"
          :aria-label="`Excluir ${reserva.descricao}`"
          @click="paraExcluir = reserva"
        >
          <IconeMaterial nome="delete" />
        </button>
      </li>
    </ul>

    <form class="flex flex-col gap-3 border-t border-borda pt-4" novalidate @submit.prevent="salvar">
      <div class="grid grid-cols-1 gap-3 md:grid-cols-[2fr_1fr]">
        <label :class="rotulo">
          {{ editando === null ? 'Nova reserva' : 'Descrição da reserva' }}
          <input id="reserva-descricao" v-model="descricao" maxlength="200" :class="campo" />
        </label>
        <label :class="rotulo">
          Valor (R$)
          <input
            id="reserva-valor"
            v-model="valor"
            inputmode="decimal"
            autocomplete="off"
            placeholder="0,00"
            :class="[campo, 'tabular-nums']"
          />
        </label>
      </div>
      <p v-if="erro" class="rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro" role="alert">
        {{ erro }}
      </p>
      <div class="flex justify-end gap-3 max-md:flex-wrap max-md:[&>button]:flex-1">
        <button v-if="editando !== null" type="button" :class="botaoSecundario" @click="limpar">
          Cancelar edição
        </button>
        <button type="submit" :class="botaoPrincipal" :disabled="enviando">
          {{ enviando ? 'Salvando...' : editando === null ? 'Adicionar reserva' : 'Salvar reserva' }}
        </button>
      </div>
    </form>

    <JanelaDeConfirmacao
      v-if="paraExcluir"
      titulo="Excluir reserva?"
      rotulo="Excluir"
      :acao="excluir"
      @fechar="paraExcluir = null"
      @feito="excluida"
      @desatualizado="excluida"
    >
      {{ paraExcluir.descricao }}, {{ formatarCentavos(paraExcluir.valorCentavos) }}. Não é possível
      desfazer.
    </JanelaDeConfirmacao>
  </section>
</template>
