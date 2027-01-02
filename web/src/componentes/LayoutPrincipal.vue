<script setup lang="ts">
import { computed, ref } from 'vue'
import { nomeDe, percentuaisDe } from '../lancamentos/textos'
import { useCasa } from '../stores/casa'
import { useSessao } from '../stores/sessao'
import { CORES_DA_PESSOA } from './aparencia'
import { botaoSecundario } from './botoes'
import IconeMaterial from './IconeMaterial.vue'
import MenuInferior from './MenuInferior.vue'

const versao = __VERSAO__
const sessao = useSessao()
const casa = useCasa()
const saindo = ref(false)
const erroAoSair = ref('')

const proporcao = computed(() => {
  if (casa.percentualDono === null || !casa.membros.length) return ''
  const percentuais = percentuaisDe(casa.percentualDono)
  return (['dono', 'outra'] as const)
    .map((pessoa) => `${nomeDe(casa.membros, pessoa)} ${percentuais[pessoa]}%`)
    .join(' · ')
})

const TELAS = [
  { caminho: '/', nome: 'Resumo', icone: 'dashboard' },
  { caminho: '/lancamentos', nome: 'Lançamentos', icone: 'receipt_long' },
  { caminho: '/importar-fatura', nome: 'Importar fatura', icone: 'upload_file' },
  { caminho: '/contas-fixas', nome: 'Contas fixas', icone: 'calendar_month' },
  { caminho: '/acerto', nome: 'Acerto', icone: 'swap_horiz' },
  { caminho: '/acompanhamento', nome: 'Acompanhamento', icone: 'bar_chart' },
  { caminho: '/configuracoes', nome: 'Configurações', icone: 'settings' },
] as const

const item =
  'flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-texto-suave hover:bg-fundo-suave'

async function sair() {
  saindo.value = true
  erroAoSair.value = ''
  try {
    await sessao.sair()
  } catch (falha) {
    erroAoSair.value = (falha as Error).message
  } finally {
    saindo.value = false
  }
}
</script>

<template>
  <div class="flex min-h-screen">
    <aside
      class="sticky top-0 flex max-lg:hidden h-screen w-64 shrink-0 flex-col gap-8 overflow-y-auto border-r border-borda bg-white p-6"
    >
      <div class="flex items-center gap-2">
        <span
          class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primaria text-white"
        >
          <IconeMaterial nome="home" class="!size-6" />
        </span>
        <div class="min-w-0">
          <p class="font-titulo font-semibold">Casa em Dia</p>
          <p v-if="proporcao" class="proporcao text-[13px] break-words text-texto-suave">
            {{ proporcao }}
          </p>
        </div>
      </div>
      <nav aria-label="Menu principal" class="-mx-0.5 flex flex-col gap-1">
        <RouterLink
          v-for="tela in TELAS"
          :key="tela.caminho"
          :to="tela.caminho"
          :class="item"
          exact-active-class="!bg-primaria-suave !text-primaria-texto"
        >
          <IconeMaterial :nome="tela.icone" class="!size-5" />
          {{ tela.nome }}
        </RouterLink>
      </nav>
      <div v-if="sessao.usuario" class="mt-auto flex flex-col gap-3 border-t border-borda pt-4">
        <div class="flex items-center gap-2">
          <span
            class="flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold"
            :class="CORES_DA_PESSOA[sessao.usuario.pessoa]"
            aria-hidden="true"
          >
            {{ sessao.usuario.nome.charAt(0).toUpperCase() }}
          </span>
          <div class="min-w-0">
            <p class="text-sm font-semibold break-words">{{ sessao.usuario.nome }}</p>
            <p class="text-[13px] text-texto-suave">
              {{ sessao.usuario.pessoa === 'dono' ? 'Dono da conta' : 'Divide as contas' }}
            </p>
          </div>
        </div>
        <p class="flex items-center gap-1 text-[13px] text-texto-suave">
          <IconeMaterial nome="lock" class="!size-3.5" />
          Dados pessoais privados
        </p>
        <p v-if="erroAoSair" class="rounded-xl bg-erro-suave p-3 text-sm text-erro" role="alert">
          {{ erroAoSair }}
        </p>
        <button type="button" :class="botaoSecundario" :disabled="saindo" @click="sair">
          <IconeMaterial nome="logout" />
          {{ saindo ? 'Saindo...' : 'Sair' }}
        </button>
        <p class="versao text-center text-xs text-texto-suave">Versão {{ versao }}</p>
      </div>
    </aside>
    <main
      class="min-w-0 flex-1 pb-[var(--altura-menu)] max-lg:pr-[env(safe-area-inset-right)] max-lg:pl-[env(safe-area-inset-left)]"
    >
      <slot />
    </main>
    <MenuInferior :proporcao="proporcao" :saindo="saindo" :erro-ao-sair="erroAoSair" @sair="sair" />
  </div>
</template>
