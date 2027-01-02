<script setup lang="ts">
import { nomeDoMes } from '../lancamentos/textos'
import IconeMaterial from './IconeMaterial.vue'

defineProps<{ mes: string }>()
</script>

<template>
  <div
    class="aviso-previsao flex items-start gap-3 rounded-xl bg-aviso-suave px-4 py-3 text-sm text-aviso-texto"
    role="status"
  >
    <IconeMaterial nome="info" class="!size-5 shrink-0" />
    <p>
      <strong>{{ nomeDoMes(mes) }} é uma previsão.</strong> Inclui as contas fixas e as parcelas
      do cartão que ainda serão lançadas, e os valores podem mudar. O que está marcado como "Previsto" não pode ser editado,
      excluído nem pago.
    </p>
  </div>
</template>
