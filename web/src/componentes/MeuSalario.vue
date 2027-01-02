<script setup lang="ts">
import { ref } from 'vue'
import type { ErroDaApi } from '../api'
import { mensagemComCampos, nomeDoMes } from '../lancamentos/textos'
import type { Renda } from '../lancamentos/tipos'
import { lerReais, paraCampo } from '../lancamentos/valores'
import { useSessao } from '../stores/sessao'
import { botaoPrincipal, botaoSecundario, campo, rotulo } from './botoes'
import IconeMaterial from './IconeMaterial.vue'
import JanelaDeConfirmacao from './JanelaDeConfirmacao.vue'
import SeloPrivado from './SeloPrivado.vue'

const props = defineProps<{ mes: string; renda: Renda | null; outra: string }>()
const emit = defineEmits<{ mudou: [] }>()

const sessao = useSessao()
const texto = ref(props.renda ? paraCampo(props.renda.valorCentavos) : '')
const visivel = ref(true)
const enviando = ref(false)
const erro = ref('')
const salvo = ref(false)
const removendo = ref(false)

async function salvar() {
  if (enviando.value) return
  const valorCentavos = lerReais(texto.value)
  salvo.value = false
  erro.value = ''
  if (valorCentavos === null || valorCentavos < 0) {
    erro.value = 'Informe o salário no formato 1.234,56'
    return
  }
  enviando.value = true
  try {
    await sessao.pedirLogado(`/api/rendas/${props.mes}`, {
      metodo: 'PUT',
      corpo: { valorCentavos },
    })
    salvo.value = true
    emit('mudou')
  } catch (falha) {
    erro.value = mensagemComCampos(falha as ErroDaApi)
  } finally {
    enviando.value = false
  }
}

const remover = () => sessao.pedirLogado(`/api/rendas/${props.mes}`, { metodo: 'DELETE' })

function removido() {
  removendo.value = false
  texto.value = ''
  salvo.value = false
  emit('mudou')
}
</script>

<template>
  <section class="salario rounded-2xl border border-borda bg-white p-4 md:p-6">
    <div class="flex items-center gap-2">
      <h2 class="text-xl font-semibold">Meu salário</h2>
      <SeloPrivado>Privado</SeloPrivado>
    </div>
    <p class="mt-1 mb-4 text-[13px] text-texto-suave">
      Usado só para calcular a sua sobra de {{ nomeDoMes(mes) }} e, do mês atual em diante, dos
      meses sem outro salário. {{ outra }} não vê este valor.
    </p>
    <form class="flex flex-col gap-4" novalidate @submit.prevent="salvar">
      <div class="flex items-end gap-2">
        <label :class="[rotulo, 'flex-1']">
          Salário antes dos descontos lançados no app (R$)
          <input
            id="salario"
            v-model="texto"
            :type="visivel ? 'text' : 'password'"
            inputmode="decimal"
            autocomplete="off"
            placeholder="0,00"
            :class="[campo, 'tabular-nums']"
            @input="salvo = false"
          />
        </label>
        <button
          type="button"
          :class="botaoSecundario"
          :aria-label="visivel ? 'Esconder salário' : 'Mostrar salário'"
          @click="visivel = !visivel"
        >
          <IconeMaterial :nome="visivel ? 'visibility_off' : 'visibility'" class="!size-5" />
        </button>
      </div>
      <p class="ajuda-do-salario text-[13px] text-texto-suave">
        Se um desconto em folha, como o plano de saúde, está lançado no app, informe o salário sem
        tirá-lo: o lançamento já é abatido na sobra.
      </p>
      <p v-if="!renda" class="text-[13px] text-texto-suave">
        Nenhum salário cadastrado neste mês.
      </p>
      <p v-if="erro" class="rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro" role="alert">
        {{ erro }}
      </p>
      <p v-if="salvo" class="text-sm text-sucesso-texto" role="status">Salário salvo.</p>
      <div class="flex justify-end gap-3 max-md:[&>button]:flex-1">
        <button
          v-if="renda"
          type="button"
          :class="[botaoSecundario, 'remover-salario']"
          @click="removendo = true"
        >
          Remover
        </button>
        <button type="submit" :class="botaoPrincipal" :disabled="enviando">
          {{ enviando ? 'Salvando...' : 'Salvar salário' }}
        </button>
      </div>
    </form>

    <JanelaDeConfirmacao
      v-if="removendo"
      titulo="Remover salário?"
      rotulo="Remover"
      :acao="remover"
      @fechar="removendo = false"
      @feito="removido"
      @desatualizado="removido"
    >
      A sobra de {{ nomeDoMes(mes) }} deixa de usar este valor. Do mês atual em diante, vale o
      último salário informado antes, se houver.
    </JanelaDeConfirmacao>
  </section>
</template>
