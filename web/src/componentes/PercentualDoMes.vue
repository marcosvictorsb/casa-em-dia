<script setup lang="ts">
import type { Pessoa } from '@financeiro/dominio'
import { computed, ref } from 'vue'
import type { ErroDaApi } from '../api'
import {
  hoje,
  mensagemComCampos,
  nomeDe,
  nomeDoMes,
  percentuaisDe,
} from '../lancamentos/textos'
import type { Membro, Percentual } from '../lancamentos/tipos'
import { lerReais } from '../lancamentos/valores'
import { useSessao } from '../stores/sessao'
import { botaoPrincipal, campo } from './botoes'
import IconeMaterial from './IconeMaterial.vue'

const props = defineProps<{ dados: Percentual; membros: Membro[] }>()
const emit = defineEmits<{ mudou: [] }>()

const sessao = useSessao()
const texto = ref(percentuaisDe(props.dados.percentualDono).dono)
const enviando = ref(false)
const erro = ref('')
const salvo = ref(false)

// Duas casas decimais, como nos centavos: "72,5" vira 7250 pontos base
const digitado = computed(() => {
  const pontos = lerReais(texto.value)
  return pontos !== null && pontos >= 0 && pontos <= 10000 ? pontos : null
})
const mostrado = computed(() =>
  props.dados.podeEditar ? (digitado.value ?? props.dados.percentualDono) : props.dados.percentualDono,
)
const passado = computed(() => props.dados.mes < hoje().slice(0, 7))
const nome = (pessoa: Pessoa) => nomeDe(props.membros, pessoa)

async function salvar() {
  if (enviando.value) return
  salvo.value = false
  erro.value = ''
  if (digitado.value === null) {
    erro.value = 'Informe um percentual de 0 a 100, com até duas casas'
    return
  }
  enviando.value = true
  try {
    await sessao.pedirLogado(`/api/percentual/${props.dados.mes}`, {
      metodo: 'PUT',
      corpo: { percentualDono: digitado.value },
    })
    salvo.value = true
    emit('mudou')
  } catch (falha) {
    erro.value = mensagemComCampos(falha as ErroDaApi)
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <section class="percentual rounded-2xl border border-borda bg-white p-4 md:p-6">
    <h2 class="text-xl font-semibold">Percentual de divisão</h2>
    <p class="mt-1 mb-4 text-[13px] text-texto-suave">
      Divisão padrão dos gastos compartilhados em {{ nomeDoMes(dados.mes) }}.
    </p>
    <form class="flex flex-col gap-4" novalidate @submit.prevent="salvar">
      <div class="rounded-xl border border-borda bg-fundo-suave p-4">
        <div class="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
          <div
            v-for="pessoa in ['dono', 'outra'] as const"
            :key="pessoa"
            class="flex min-h-16 items-center gap-2 rounded-xl border border-borda bg-white px-4 text-sm font-semibold"
          >
            <span
              class="size-3 rounded-full"
              :class="pessoa === 'dono' ? 'bg-dono' : 'bg-outra'"
              aria-hidden="true"
            />
            <label v-if="pessoa === 'dono' && dados.podeEditar" class="flex flex-1 items-center gap-2">
              {{ nome('dono') }}
              <input
                id="percentual"
                v-model="texto"
                inputmode="decimal"
                autocomplete="off"
                :class="[campo, 'ml-auto !w-24 text-right tabular-nums']"
                @input="salvo = false"
              />
              %
            </label>
            <template v-else>
              {{ nome(pessoa) }}
              <span class="ml-auto font-titulo text-2xl font-bold tabular-nums">
                {{ percentuaisDe(mostrado)[pessoa] }}%
              </span>
            </template>
          </div>
        </div>
        <div class="mt-4 flex h-3 overflow-hidden rounded-full bg-outra" aria-hidden="true">
          <div class="bg-dono" :style="{ width: `${mostrado / 100}%` }" />
        </div>
      </div>

      <p
        v-if="dados.podeEditar"
        class="regra flex gap-2 rounded-xl bg-aviso-suave px-4 py-3 text-[13px] text-aviso-texto"
      >
        <IconeMaterial nome="info" class="!size-5" />
        <span v-if="passado">
          A mudança vale só para {{ nomeDoMes(dados.mes) }}. Os outros meses não mudam.
        </span>
        <span v-else>
          A mudança recalcula {{ nomeDoMes(dados.mes) }}. Meses passados não mudam, e meses futuros
          que já têm gastos mantêm o valor deles.
        </span>
      </p>

      <p v-if="erro" class="rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro" role="alert">
        {{ erro }}
      </p>
      <p v-if="salvo" class="text-sm text-sucesso-texto" role="status">Divisão salva.</p>
      <div v-if="dados.podeEditar" class="flex justify-end max-md:[&>button]:w-full">
        <button type="submit" :class="botaoPrincipal" :disabled="enviando">
          <IconeMaterial nome="check" />
          {{ enviando ? 'Salvando...' : 'Salvar divisão' }}
        </button>
      </div>
      <p v-else class="text-sm text-texto-suave">
        Somente {{ nome('dono') }}, dono da casa, pode mudar o percentual.
      </p>
    </form>
  </section>
</template>
