<script setup lang="ts">
import { formatarCentavos, partesPorCategoria } from '@financeiro/dominio'
import { computed } from 'vue'
import { iconeDaCategoria } from '../componentes/aparencia'
import AvisoDePrevisao from '../componentes/AvisoDePrevisao.vue'
import BarraSuperior from '../componentes/BarraSuperior.vue'
import BotaoNovoGasto from '../componentes/BotaoNovoGasto.vue'
import { botaoPrincipal, botaoSecundario } from '../componentes/botoes'
import EstadoDaTela from '../componentes/EstadoDaTela.vue'
import IconeMaterial from '../componentes/IconeMaterial.vue'
import SeletorDeMes from '../componentes/SeletorDeMes.vue'
import SeloDaDivisao from '../componentes/SeloDaDivisao.vue'
import SeloDaPessoa from '../componentes/SeloDaPessoa.vue'
import SeloPrevisto from '../componentes/SeloPrevisto.vue'
import SeloPrivado from '../componentes/SeloPrivado.vue'
import SituacaoDoAcerto from '../componentes/SituacaoDoAcerto.vue'
import { useDadosDoMes } from '../lancamentos/dados-do-mes'
import {
  dataCurta,
  ehPrivado,
  explicacaoDoSaldo,
  fraseDoSaldo,
  nomeDe,
  nomeDoMes,
  outraPessoa,
  percentuaisDe,
} from '../lancamentos/textos'
import type { LancamentosDoMes, ResumoDoMes } from '../lancamentos/tipos'
import { useSessao } from '../stores/sessao'

const sessao = useSessao()
const { mes, eu, membros, dados, erro, carregar, gastoSalvo } = useDadosDoMes(async (pedido) => {
  // Em sequência: as duas rotas geram as contas fixas do mês
  const resumo = await sessao.pedirLogado<ResumoDoMes>(`/api/resumo?mes=${pedido}`)
  const { lancamentos } = await sessao.pedirLogado<LancamentosDoMes>(
    `/api/lancamentos?mes=${pedido}`,
  )
  return { ...resumo, lancamentos }
})

const nomeDaOutra = computed(() => nomeDe(membros.value, outraPessoa(eu.value)))

const categorias = computed(() => {
  if (!dados.value) return []
  const lista = partesPorCategoria(dados.value.lancamentos, eu.value, dados.value.percentualDono)
  // A barra é relativa à maior categoria. Estorno não desenha barra
  const maior = Math.max(...lista.map((item) => item.total), 1)
  return lista.map((item) => ({ ...item, largura: Math.max(0, (item.total / maior) * 100) }))
})

/** A API manda em ordem de data. */
const ultimos = computed(() => dados.value?.lancamentos.slice(-5).reverse() ?? [])

const cartao = 'rounded-2xl border border-borda bg-white p-6'
</script>

<template>
  <BarraSuperior titulo="Resumo do mês">
    <SeletorDeMes v-model="mes" />
    <template #acao>
      <BotaoNovoGasto
        :do-mes="dados"
        :eu="eu"
        :membros="membros"
        @salvo="gastoSalvo"
        @desatualizado="carregar"
      />
    </template>
  </BarraSuperior>

  <div class="flex flex-col gap-6 p-8">
    <EstadoDaTela
      v-if="erro || !dados"
      :erro="erro"
      carregando="Carregando resumo..."
      @tentar="carregar"
    />

    <template v-else>
      <AvisoDePrevisao v-if="dados.previsao" :mes="dados.mes" />

      <div class="grid grid-cols-2 gap-6">
        <section class="acerto rounded-2xl border border-borda bg-primaria-suave p-6">
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-sans font-semibold text-primaria-texto">
              {{ dados.previsao ? 'Acerto previsto' : 'Acerto do mês' }}
            </h2>
            <SituacaoDoAcerto :resumo="dados" />
          </div>
          <p class="my-3 font-titulo text-3xl font-bold tabular-nums text-primaria-texto">
            {{ fraseDoSaldo(dados.saldo, eu, membros, dados.previsao) }}
          </p>
          <p class="mb-4 text-[13px] text-primaria-texto">
            {{ explicacaoDoSaldo(dados, membros) }}
          </p>
          <RouterLink to="/acerto" :class="botaoPrincipal">
            <IconeMaterial nome="swap_horiz" class="!size-5" />
            Ver acerto detalhado
          </RouterLink>
        </section>

        <section :class="[cartao, 'minha-parte']">
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-sans font-semibold text-texto-suave">
              Sua parte {{ dados.previsao ? 'prevista ' : '' }}nos gastos do mês
            </h2>
            <SeloPrivado />
          </div>
          <p class="my-3 font-titulo text-4xl font-bold tabular-nums">
            {{ formatarCentavos(dados.minhaParte) }}
          </p>
          <SeloDaPessoa :pessoa="eu">
            Sua parte: {{ percentuaisDe(dados.percentualDono)[eu] }}% padrão
          </SeloDaPessoa>
          <p class="mt-2 text-[13px] text-texto-suave">
            Inclui sua parte nos gastos divididos e os gastos só seus.
          </p>
        </section>
      </div>

      <section :class="[cartao, 'pessoal']">
        <div class="flex flex-wrap items-center gap-2 border-b border-borda pb-4">
          <h2 class="text-xl font-semibold">Minha sobra</h2>
          <SeloPrivado />
          <SeloPrevisto v-if="dados.previsao" />
          <p class="ml-auto text-[13px] text-texto-suave">
            Seu salário, sobra e reservas ficam ocultos para {{ nomeDaOutra }}
          </p>
        </div>

        <div v-if="dados.salario === null" class="sem-salario pt-4">
          <p class="font-semibold">
            {{
              dados.previsao
                ? `Cadastre o salário de ${nomeDoMes(dados.mes)} para ver a sobra prevista`
                : 'Cadastre seu salário para ver a sobra'
            }}
          </p>
          <p class="mt-1 mb-3 text-sm text-texto-suave">
            <template v-if="dados.previsao">
              A sobra precisa do salário daquele mês: o de outro mês não é repetido. Só você vê o
              valor.
            </template>
            <template v-else>Só você vê o valor. Ele vale para {{ nomeDoMes(dados.mes) }}.</template>
          </p>
          <RouterLink to="/configuracoes" :class="botaoSecundario">Cadastrar salário</RouterLink>
        </div>
        <dl v-else class="grid grid-cols-4 gap-6 pt-4 tabular-nums">
          <div>
            <dt class="text-[13px] text-texto-suave">Meu salário</dt>
            <dd class="font-titulo text-xl font-semibold">{{ formatarCentavos(dados.salario) }}</dd>
          </div>
          <div>
            <dt class="text-[13px] text-texto-suave">Menos minha parte dos gastos</dt>
            <dd class="font-titulo text-xl font-semibold">
              {{ formatarCentavos(dados.minhaParte) }}
            </dd>
          </div>
          <div>
            <dt class="text-[13px] text-texto-suave">Menos minhas reservas</dt>
            <dd class="font-titulo text-xl font-semibold">
              {{ formatarCentavos(dados.totalReservas) }}
            </dd>
            <dd
              v-for="reserva in dados.reservas"
              :key="reserva.id"
              class="text-[13px] break-words text-texto-suave"
            >
              {{ reserva.descricao }}: {{ formatarCentavos(reserva.valorCentavos) }}
            </dd>
          </div>
          <div class="sobra">
            <dt class="text-[13px] text-texto-suave">Sobra prevista no mês</dt>
            <dd
              class="font-titulo text-2xl font-bold"
              :class="dados.sobra! < 0 ? 'text-erro' : 'text-sucesso'"
            >
              {{ formatarCentavos(dados.sobra!) }}
            </dd>
            <dd v-if="dados.sobra! < 0" class="text-[13px] text-erro">Falta dinheiro no mês</dd>
          </div>
        </dl>
      </section>

      <div class="grid grid-cols-[3fr_2fr] items-start gap-6">
        <section :class="[cartao, 'ultimos']">
          <div class="mb-4 flex items-center justify-between gap-4">
            <h2 class="text-xl font-semibold">Últimos lançamentos</h2>
            <RouterLink to="/lancamentos" :class="botaoSecundario">Ver todos</RouterLink>
          </div>
          <p v-if="!ultimos.length" class="py-6 text-center text-sm text-texto-suave">
            Nenhum lançamento em {{ nomeDoMes(dados.mes) }}.
          </p>
          <table v-else class="w-full text-sm">
            <thead class="border-b border-borda text-left text-xs text-texto-suave">
              <tr>
                <th class="py-2 font-semibold">Data</th>
                <th class="py-2 font-semibold">Descrição</th>
                <th class="py-2 font-semibold">
                  {{ dados.previsao ? 'Quem paga' : 'Pagou' }}
                </th>
                <th class="py-2 font-semibold">Divisão</th>
                <th class="py-2 text-right font-semibold">Valor</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-borda">
              <tr v-for="item in ultimos" :key="item.id">
                <td class="py-3 whitespace-nowrap">{{ dataCurta(item.data) }}</td>
                <td class="py-3 pr-2">
                  <span class="block break-words">{{ item.descricao }}</span>
                  <SeloPrevisto v-if="item.previsto" class="mr-2" />
                  <span class="text-[13px] text-texto-suave">{{ item.categoria }}</span>
                  <span
                    v-if="ehPrivado(item, eu, dados.percentualDono)"
                    class="ml-2 inline-flex items-center gap-1 text-xs text-texto-suave"
                  >
                    <IconeMaterial nome="lock" class="!size-3" />
                    Privado
                  </span>
                </td>
                <td class="py-3">
                  <SeloDaPessoa :pessoa="item.pagoPor">
                    {{ nomeDe(membros, item.pagoPor) }}
                  </SeloDaPessoa>
                </td>
                <td class="py-3">
                  <SeloDaDivisao
                    :divisao="item.divisao"
                    :eu="eu"
                    :membros="membros"
                    :percentual-dono="dados.percentualDono"
                  />
                </td>
                <td class="py-3 text-right font-semibold whitespace-nowrap tabular-nums">
                  {{ formatarCentavos(item.valor) }}
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <section :class="[cartao, 'categorias']">
          <h2 class="text-xl font-semibold">Gastos por categoria</h2>
          <p class="mb-4 text-[13px] text-texto-suave">
            Só a sua parte{{ dados.previsao ? ', com valores previstos' : '' }}
          </p>
          <p v-if="!categorias.length" class="py-6 text-center text-sm text-texto-suave">
            Nenhum gasto seu em {{ nomeDoMes(dados.mes) }}.
          </p>
          <ul v-else class="flex flex-col gap-4">
            <li v-for="item in categorias" :key="item.categoria">
              <div class="flex items-center gap-2 text-sm">
                <IconeMaterial :nome="iconeDaCategoria(item.categoria)" class="text-primaria" />
                <span>{{ item.categoria }}</span>
                <span class="ml-auto font-semibold tabular-nums">
                  {{ formatarCentavos(item.total) }}
                </span>
              </div>
              <div class="mt-1 h-2 rounded-full bg-fundo-suave" aria-hidden="true">
                <div class="h-2 rounded-full bg-primaria" :style="{ width: `${item.largura}%` }" />
              </div>
            </li>
          </ul>
        </section>
      </div>
    </template>
  </div>
</template>
