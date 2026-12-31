<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import LayoutPrincipal from './componentes/LayoutPrincipal.vue'
import { useSessao } from './stores/sessao'

const rota = useRoute()
const router = useRouter()
const sessao = useSessao()

// Ao voltar para a aba, confere se a conta ainda é a mesma
function aoVoltar() {
  if (document.visibilityState === 'hidden' || !sessao.usuario) return
  // Sem rede, fica como está: o próximo pedido confere de novo
  sessao.conferir().catch(() => {})
}
onMounted(() => {
  window.addEventListener('focus', aoVoltar)
  document.addEventListener('visibilitychange', aoVoltar)
})
onUnmounted(() => {
  window.removeEventListener('focus', aoVoltar)
  document.removeEventListener('visibilitychange', aoVoltar)
})

// Saída ou 401: sem usuário, nenhuma tela privada continua aberta
watch(
  () => sessao.usuario,
  (usuario) => {
    if (!usuario && !rota.meta.publica) router.replace('/entrar')
  },
)
</script>

<template>
  <!-- Até a guarda decidir a primeira tela, nenhuma rota está ativa -->
  <p v-if="rota.matched.length === 0" class="p-10 text-center text-texto-suave" role="status">
    Carregando...
  </p>
  <RouterView v-else-if="rota.meta.publica" />
  <LayoutPrincipal v-else :key="sessao.trocas">
    <p
      v-if="sessao.avisoDeTroca"
      class="troca-de-conta bg-aviso-suave px-4 md:px-8 py-3 text-sm text-aviso-texto"
      role="alert"
    >
      {{ sessao.avisoDeTroca }}
    </p>
    <RouterView />
  </LayoutPrincipal>
</template>
