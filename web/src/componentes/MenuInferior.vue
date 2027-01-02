<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useSessao } from '../stores/sessao'
import { CORES_DA_PESSOA } from './aparencia'
import { botaoSecundario } from './botoes'
import IconeMaterial from './IconeMaterial.vue'

// Menu do telefone e do tablet. No computador vale o menu lateral
const versao = __VERSAO__
defineProps<{ proporcao: string; saindo: boolean; erroAoSair: string }>()
defineEmits<{ sair: [] }>()

const sessao = useSessao()
const rota = useRoute()

const TELAS = [
  { caminho: '/', nome: 'Resumo', icone: 'dashboard' },
  { caminho: '/lancamentos', nome: 'Lançamentos', icone: 'receipt_long' },
  { caminho: '/acerto', nome: 'Acerto', icone: 'swap_horiz' },
] as const
const OUTRAS = [
  { caminho: '/acompanhamento', nome: 'Acompanhamento', icone: 'bar_chart' },
  { caminho: '/contas-fixas', nome: 'Contas fixas', icone: 'calendar_month' },
  { caminho: '/importar-fatura', nome: 'Importar fatura', icone: 'upload_file' },
  { caminho: '/configuracoes', nome: 'Configurações', icone: 'settings' },
] as const

const emOutra = computed(() => OUTRAS.some((tela) => tela.caminho === rota.path))

const aberto = ref(false)
const janela = ref<HTMLDialogElement>()

async function abrir() {
  aberto.value = true
  await nextTick()
  janela.value?.showModal()
}

const fechar = () => (aberto.value = false)
watch(() => rota.path, fechar)

// Virar o tablet pode levar ao layout do computador, que não tem este menu
const computador = window.matchMedia('(min-width: 1024px)')
const aoMudarDeLargura = () => computador.matches && fechar()
onMounted(() => computador.addEventListener('change', aoMudarDeLargura))
onUnmounted(() => computador.removeEventListener('change', aoMudarDeLargura))

const item =
  'flex min-h-16 min-w-0 cursor-pointer flex-col items-center justify-center gap-1 text-xs font-semibold text-texto-suave focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primaria'
const marcado = 'bg-primaria-suave !text-primaria-texto'
</script>

<template>
  <nav
    aria-label="Menu inferior"
    class="menu-inferior fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-borda bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
  >
    <RouterLink
      v-for="tela in TELAS"
      :key="tela.caminho"
      :to="tela.caminho"
      :class="item"
      :exact-active-class="marcado"
    >
      <IconeMaterial :nome="tela.icone" class="!size-6" />
      {{ tela.nome }}
    </RouterLink>
    <button
      type="button"
      :class="[item, 'mais', emOutra && marcado]"
      aria-haspopup="dialog"
      :aria-expanded="aberto"
      @click="abrir"
    >
      <IconeMaterial nome="more_horiz" class="!size-6" />
      Mais
    </button>
  </nav>

  <dialog
    v-if="aberto"
    ref="janela"
    aria-label="Mais opções"
    class="menu-mais mx-auto mt-auto mb-0 max-h-[90dvh] w-full max-w-full overflow-y-auto rounded-t-2xl bg-white text-texto backdrop:bg-texto/40 md:max-w-md"
    @click.self="fechar"
    @cancel.prevent="fechar"
    @close="fechar"
  >
    <div class="flex flex-col gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div v-if="sessao.usuario" class="flex items-center gap-3">
        <span
          class="flex size-10 shrink-0 items-center justify-center rounded-full font-bold"
          :class="CORES_DA_PESSOA[sessao.usuario.pessoa]"
          aria-hidden="true"
        >
          {{ sessao.usuario.nome.charAt(0).toUpperCase() }}
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-sm font-semibold break-words">{{ sessao.usuario.nome }}</p>
          <p class="text-[13px] break-words text-texto-suave">
            {{ sessao.usuario.pessoa === 'dono' ? 'Dono da conta' : 'Divide as contas' }}
            <template v-if="proporcao"> · {{ proporcao }}</template>
          </p>
        </div>
        <button
          type="button"
          class="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl hover:bg-fundo-suave"
          aria-label="Fechar"
          @click="fechar"
        >
          <IconeMaterial nome="close" class="!size-5" />
        </button>
      </div>
      <nav aria-label="Outras telas" class="flex flex-col gap-1 border-t border-borda pt-3">
        <RouterLink
          v-for="tela in OUTRAS"
          :key="tela.caminho"
          :to="tela.caminho"
          class="flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-semibold"
          :exact-active-class="marcado"
          @click="fechar"
        >
          <IconeMaterial :nome="tela.icone" class="!size-5" />
          {{ tela.nome }}
        </RouterLink>
      </nav>
      <p class="flex items-center gap-1 text-[13px] text-texto-suave">
        <IconeMaterial nome="lock" class="!size-3.5" />
        Dados pessoais privados
      </p>
      <p v-if="erroAoSair" class="rounded-xl bg-erro-suave p-3 text-sm text-erro" role="alert">
        {{ erroAoSair }}
      </p>
      <button type="button" :class="[botaoSecundario, 'sair']" :disabled="saindo" @click="$emit('sair')">
        <IconeMaterial nome="logout" />
        {{ saindo ? 'Saindo...' : 'Sair' }}
      </button>
      <p class="versao text-center text-xs text-texto-suave">Versão {{ versao }}</p>
    </div>
  </dialog>
</template>
