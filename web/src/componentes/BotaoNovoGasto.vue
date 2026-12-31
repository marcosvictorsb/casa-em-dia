<script setup lang="ts">
import type { Pessoa } from '@financeiro/dominio'
import { ref, shallowRef } from 'vue'
import type { Lancamento, Membro, Opcoes } from '../lancamentos/tipos'
import { useSessao } from '../stores/sessao'
import { botaoFlutuante, botaoPrincipal } from './botoes'
import IconeMaterial from './IconeMaterial.vue'
import JanelaDeGasto from './JanelaDeGasto.vue'

const props = defineProps<{
  /** Nulo enquanto a tela não carregou o mês. */
  doMes: { mes: string; percentualDono: number } | null
  eu: Pessoa
  membros: Membro[]
}>()
const emit = defineEmits<{ salvo: [Lancamento]; desatualizado: [] }>()

const sessao = useSessao()
const opcoes = shallowRef<Opcoes | null>(null)
const aberta = ref(false)
const abrindo = ref(false)
const erro = ref('')

async function abrir() {
  if (abrindo.value || !props.doMes) return
  abrindo.value = true
  erro.value = ''
  try {
    opcoes.value ??= await sessao.pedirLogado<Opcoes>('/api/opcoes')
    aberta.value = true
  } catch (falha) {
    erro.value = (falha as Error).message
  } finally {
    abrindo.value = false
  }
}

function salvo(lancamento: Lancamento) {
  aberta.value = false
  emit('salvo', lancamento)
}
</script>

<template>
  <div class="flex items-center gap-3 max-md:contents">
    <p v-if="erro" class="text-sm text-erro" role="alert">{{ erro }}</p>
    <button
      type="button"
      :class="[botaoPrincipal, botaoFlutuante, 'novo-gasto']"
      :disabled="!doMes || abrindo"
      @click="abrir"
    >
      <IconeMaterial nome="add" class="!size-5" />
      Novo gasto
    </button>
  </div>
  <JanelaDeGasto
    v-if="aberta && opcoes && doMes"
    :lancamento="null"
    :mes-aberto="doMes.mes"
    :percentual-aberto="doMes.percentualDono"
    :eu="eu"
    :membros="membros"
    :opcoes="opcoes"
    @fechar="aberta = false"
    @salvo="salvo"
    @desatualizado="emit('desatualizado')"
  />
</template>
