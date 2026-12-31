<script setup lang="ts">
import { formatarCentavos } from '@financeiro/dominio'
import { ref } from 'vue'
import type { ErroDaApi } from '../api'
import { hoje, mensagemComCampos } from '../lancamentos/textos'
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
import IconeMaterial from './IconeMaterial.vue'
import JanelaModal from './JanelaModal.vue'

const props = defineProps<{
  mes: string
  /** O que falta, como está na tela. */
  falta: number
  parcial: boolean
  pagante: string
}>()
const emit = defineEmits<{ fechar: []; registrado: []; desatualizado: [mensagem: string] }>()

const sessao = useSessao()
const valorTexto = ref(props.parcial ? '' : paraCampo(props.falta))
const data = ref(hoje())
const enviando = ref(false)
const erro = ref('')

async function registrar() {
  if (enviando.value) return
  const valor = props.parcial ? lerReais(valorTexto.value) : props.falta
  erro.value = ''
  if (!valor || valor < 0 || valor > props.falta) {
    erro.value = `Informe um valor entre R$ 0,01 e ${formatarCentavos(props.falta)}`
    return
  }
  if (!data.value || data.value > hoje()) {
    erro.value = 'Informe uma data que não seja futura'
    return
  }
  enviando.value = true
  try {
    await sessao.pedirLogado('/api/acerto/pagamentos', {
      metodo: 'POST',
      corpo: { mes: props.mes, valor, faltaVista: props.falta, data: data.value },
    })
    emit('registrado')
  } catch (falha) {
    const { status, message } = falha as ErroDaApi
    // O acerto na tela está velho: fecha e recarrega
    if (status === 403 || status === 409) emit('desatualizado', message)
    else erro.value = mensagemComCampos(falha as ErroDaApi)
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <JanelaModal
    :titulo="parcial ? 'Pagamento parcial' : 'Marcar como pago'"
    :subtitulo="`Dinheiro que ${pagante} passou para você`"
    icone="payments"
    :ocupada="enviando"
    @fechar="emit('fechar')"
  >
    <form class="flex flex-col gap-5" novalidate @submit.prevent="registrar">
      <CampoDeValor v-if="parcial" v-model="valorTexto" rotulo="Valor recebido" />
      <p v-else class="text-sm">
        Registrar o recebimento de
        <strong class="tabular-nums">{{ formatarCentavos(falta) }}</strong> e quitar o mês.
      </p>
      <p v-if="parcial" class="text-[13px] text-texto-suave">
        Falta {{ formatarCentavos(falta) }}.
      </p>
      <label :class="rotulo">
        Data do pagamento
        <input id="data-do-pagamento" v-model="data" type="date" :max="hoje()" :class="campo" />
      </label>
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
            {{ enviando ? 'Registrando...' : 'Registrar' }}
          </button>
        </div>
      </div>
    </form>
  </JanelaModal>
</template>
