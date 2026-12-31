<script setup lang="ts">
import { ref } from 'vue'
import type { ErroDaApi } from '../api'
import { botaoPerigo, botaoSecundario, botoesDaJanela, rodapeDaJanela } from './botoes'
import JanelaModal from './JanelaModal.vue'

const props = defineProps<{
  titulo: string
  rotulo: string
  /** O que é feito ao confirmar. */
  acao: () => Promise<unknown>
}>()
const emit = defineEmits<{ fechar: []; feito: []; desatualizado: [mensagem: string] }>()

const ocupada = ref(false)
const erro = ref('')

async function confirmar() {
  if (ocupada.value) return
  ocupada.value = true
  erro.value = ''
  try {
    await props.acao()
    emit('feito')
  } catch (falha) {
    const { status, message } = falha as ErroDaApi
    if (status === 403 || status === 404) emit('desatualizado', message)
    else erro.value = message
  } finally {
    ocupada.value = false
  }
}
</script>

<template>
  <JanelaModal :titulo="titulo" :ocupada="ocupada" @fechar="emit('fechar')">
    <p class="text-sm"><slot /></p>
    <p v-if="erro" class="mt-3 rounded-xl bg-erro-suave px-4 py-2 text-sm text-erro" role="alert">
      {{ erro }}
    </p>
    <div :class="rodapeDaJanela">
      <div :class="[botoesDaJanela, 'mt-6']">
      <button type="button" :class="botaoSecundario" :disabled="ocupada" @click="emit('fechar')">
        Cancelar
      </button>
      <button type="button" :class="[botaoPerigo, 'confirmar']" :disabled="ocupada" @click="confirmar">
        {{ ocupada ? 'Aguarde...' : rotulo }}
      </button>
      </div>
    </div>
  </JanelaModal>
</template>
