<script setup lang="ts">
import { useRoute } from 'vue-router'

const rota = useRoute()
</script>

<template>
  <!-- Até a guarda decidir a primeira tela, nenhuma rota está ativa -->
  <p v-if="rota.matched.length === 0" class="p-10 text-center text-texto-suave" role="status">
    Carregando...
  </p>
  <RouterView v-else />
</template>
