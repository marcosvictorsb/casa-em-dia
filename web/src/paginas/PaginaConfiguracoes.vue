<script setup lang="ts">
import BarraSuperior from '../componentes/BarraSuperior.vue'
import EstadoDaTela from '../componentes/EstadoDaTela.vue'
import MeuSalario from '../componentes/MeuSalario.vue'
import MinhasReservas from '../componentes/MinhasReservas.vue'
import PercentualDoMes from '../componentes/PercentualDoMes.vue'
import SeletorDeMes from '../componentes/SeletorDeMes.vue'
import TrocarSenha from '../componentes/TrocarSenha.vue'
import { useDadosDoMes } from '../lancamentos/dados-do-mes'
import { nomeDe, outraPessoa } from '../lancamentos/textos'
import type { Percentual, Renda, Reserva } from '../lancamentos/tipos'
import { useSessao } from '../stores/sessao'

const sessao = useSessao()
const { mes, eu, membros, dados, erro, carregar } = useDadosDoMes(async (pedido) => {
  const [percentual, rendas, reservas] = await Promise.all([
    sessao.pedirLogado<Percentual>(`/api/percentual?mes=${pedido}`),
    sessao.pedirLogado<Renda[]>(`/api/rendas?mes=${pedido}`),
    sessao.pedirLogado<Reserva[]>(`/api/reservas?mes=${pedido}`),
  ])
  return { ...percentual, percentual, renda: rendas[0] ?? null, reservas }
})
</script>

<template>
  <BarraSuperior titulo="Configurações">
    <SeletorDeMes v-model="mes" />
  </BarraSuperior>

  <div class="p-4 md:p-8">
    <EstadoDaTela
      v-if="erro || !dados"
      :erro="erro"
      carregando="Carregando configurações..."
      @tentar="carregar"
    />
    <!-- A chave descarta o que foi digitado ao trocar de mês -->
    <div v-else :key="dados.mes" class="grid grid-cols-1 items-start gap-4 md:gap-6 lg:grid-cols-[3fr_2fr]">
      <PercentualDoMes :dados="dados.percentual" :membros="membros" @mudou="carregar" />
      <MeuSalario
        :mes="dados.mes"
        :renda="dados.renda"
        :outra="nomeDe(membros, outraPessoa(eu))"
        @mudou="carregar"
      />
      <MinhasReservas :mes="dados.mes" :reservas="dados.reservas" @mudou="carregar" />
    </div>
    <!-- Não depende do mês: fica fora, para não perder o que foi digitado -->
    <TrocarSenha class="mt-4 md:mt-6" />
  </div>
</template>
