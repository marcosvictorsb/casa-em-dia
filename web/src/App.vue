<script setup lang="ts">
import { watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import LayoutPrincipal from './componentes/LayoutPrincipal.vue'
import { useSessao } from './stores/sessao'

const rota = useRoute()
const router = useRouter()
const sessao = useSessao()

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
  <LayoutPrincipal v-else>
    <RouterView />
  </LayoutPrincipal>
</template>
