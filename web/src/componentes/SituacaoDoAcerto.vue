<script setup lang="ts">
import { computed } from 'vue'
import type { ResumoDoMes } from '../lancamentos/tipos'
import IconeMaterial from './IconeMaterial.vue'
import SeloPrevisto from './SeloPrevisto.vue'

const props = defineProps<{ resumo: ResumoDoMes }>()

const situacao = computed(() => {
  const { acerto, saldo, pagamentos } = props.resumo
  if (saldo.quitado) {
    const texto = pagamentos.length ? 'Quitado' : 'Nada a acertar'
    return { texto, icone: 'check_circle', cor: 'bg-sucesso-suave text-sucesso-texto' } as const
  }
  const texto =
    saldo.de !== acerto.de
      ? 'Devolução pendente'
      : pagamentos.some((p) => p.de === acerto.de) && saldo.falta < acerto.valor
        ? 'Pago em parte'
        : 'Aguardando pagamento'
  return { texto, icone: 'schedule', cor: 'bg-aviso-suave text-aviso-texto' } as const
})
</script>

<template>
  <!-- Em mês futuro não há o que aguardar nem quitar -->
  <SeloPrevisto v-if="resumo.previsao" />
  <span
    v-else
    class="situacao inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap"
    :class="situacao.cor"
  >
    <IconeMaterial :nome="situacao.icone" class="!size-3.5" />
    {{ situacao.texto }}
  </span>
</template>
