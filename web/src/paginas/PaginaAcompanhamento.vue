<script setup lang="ts">
import { computed } from 'vue'
import AvisoDePrevisao from '../componentes/AvisoDePrevisao.vue'
import BarraSuperior from '../componentes/BarraSuperior.vue'
import { escalaDe } from '../componentes/escala'
import EstadoDaTela from '../componentes/EstadoDaTela.vue'
import LinhaDeBarra from '../componentes/LinhaDeBarra.vue'
import SeletorDeMes from '../componentes/SeletorDeMes.vue'
import SeloPrevisto from '../componentes/SeloPrevisto.vue'
import SeloPrivado from '../componentes/SeloPrivado.vue'
import { useDadosDoMes } from '../lancamentos/dados-do-mes'
import { mesVizinho, nomeDe, nomeDoMes, outraPessoa, tituloDoMes } from '../lancamentos/textos'
import type { Acompanhamento } from '../lancamentos/tipos'
import { useSessao } from '../stores/sessao'

const sessao = useSessao()
const { mes, eu, membros, dados, erro, carregar } = useDadosDoMes((pedido) =>
  sessao.pedirLogado<Acompanhamento>(`/api/acompanhamento?mes=${pedido}`),
)

const nomeDaOutra = computed(() => nomeDe(membros.value, outraPessoa(eu.value)))
/** O mês aberto é o último dos seis. */
const previsao = computed(() => dados.value?.meses.at(-1)?.previsao ?? false)

const escalaDosMeses = computed(() =>
  escalaDe(
    (dados.value?.meses ?? [])
      .filter((item) => !item.vazio)
      .flatMap((item) => [item.minhaParte, item.sobra ?? 0]),
  ),
)

const origem = computed(() => {
  if (!dados.value) return []
  const { contasFixas, cartao, outros } = dados.value.origem
  return [
    { nome: 'Contas fixas', valor: contasFixas },
    { nome: 'Cartão', valor: cartao },
    { nome: 'Outros', valor: outros },
  ]
})
const semOrigem = computed(() => origem.value.every((item) => item.valor === 0))
const escalaDaOrigem = computed(() => escalaDe(origem.value.map((item) => item.valor)))

const semParcelas = computed(() => dados.value?.parcelas.every((item) => item.total === 0) ?? true)
const escalaDasParcelas = computed(() =>
  escalaDe(dados.value?.parcelas.map((item) => item.total) ?? []),
)

const escalaDasCategorias = computed(() =>
  escalaDe(dados.value?.categorias.flatMap((item) => [item.atual, item.anterior]) ?? []),
)

const cartao = 'min-w-0 rounded-2xl border border-borda bg-white p-4 md:p-6'
const semDados = 'py-6 text-center text-sm text-texto-suave'
</script>

<template>
  <BarraSuperior titulo="Acompanhamento">
    <SeletorDeMes v-model="mes" />
  </BarraSuperior>

  <div class="flex flex-col gap-4 p-4 md:gap-6 md:p-8">
    <EstadoDaTela
      v-if="erro || !dados"
      :erro="erro"
      carregando="Carregando acompanhamento..."
      @tentar="carregar"
    />

    <template v-else>
      <AvisoDePrevisao v-if="previsao" :mes="dados.mes" />

      <section :class="[cartao, 'seis-meses']" aria-labelledby="titulo-dos-meses">
        <div class="flex flex-wrap items-center gap-2">
          <h2 id="titulo-dos-meses" class="text-xl font-semibold">Últimos 6 meses</h2>
          <SeloPrivado>Só você vê a sua sobra</SeloPrivado>
        </div>
        <p class="mt-1 mb-4 text-[13px] text-texto-suave">
          Sua parte nos gastos e o que sobra do seu salário. {{ nomeDaOutra }} não vê a sua sobra.
        </p>
        <ol class="grid grid-cols-1 gap-x-8 gap-y-4 xl:grid-cols-2">
          <li v-for="item in dados.meses" :key="item.mes" class="mes border-t border-borda pt-3">
            <h3 class="mb-2 flex flex-wrap items-center gap-2 text-sm font-semibold">
              {{ tituloDoMes(item.mes) }}
              <SeloPrevisto v-if="item.previsao" />
            </h3>
            <p v-if="item.vazio" class="text-[13px] text-texto-suave">Sem lançamentos neste mês.</p>
            <div v-else class="flex flex-col gap-1">
              <LinhaDeBarra
                rotulo="Minha parte"
                :valor="item.minhaParte"
                :escala="escalaDosMeses"
                cor="bg-primaria"
              />
              <template v-if="item.sobra !== null">
                <LinhaDeBarra
                  rotulo="Minha sobra"
                  :valor="item.sobra"
                  :escala="escalaDosMeses"
                  :cor="item.sobra < 0 ? 'bg-erro' : 'bg-sobra'"
                />
                <p v-if="item.sobra < 0" class="text-[13px] text-erro">Falta dinheiro no mês</p>
                <p v-if="item.salarioDeMes" class="salario-repetido text-[13px] text-aviso-texto">
                  Com o salário de {{ nomeDoMes(item.salarioDeMes) }}, o último informado.
                </p>
              </template>
              <p v-else class="text-[13px] text-texto-suave">Sobra: salário não informado.</p>
            </div>
          </li>
        </ol>
      </section>

      <div class="grid grid-cols-1 items-start gap-4 md:gap-6 lg:grid-cols-2">
        <section :class="[cartao, 'origem']" aria-labelledby="titulo-da-origem">
          <h2 id="titulo-da-origem" class="text-xl font-semibold">Origem dos gastos</h2>
          <p class="mb-4 text-[13px] text-texto-suave">
            Só a sua parte, em {{ nomeDoMes(dados.mes) }}
          </p>
          <p v-if="semOrigem" :class="semDados">Nenhum gasto seu em {{ nomeDoMes(dados.mes) }}.</p>
          <ul v-else class="flex flex-col gap-3">
            <li v-for="item in origem" :key="item.nome">
              <LinhaDeBarra
                :rotulo="item.nome"
                :valor="item.valor"
                :escala="escalaDaOrigem"
                cor="bg-primaria"
              />
            </li>
          </ul>
        </section>

        <section :class="[cartao, 'parcelas']" aria-labelledby="titulo-das-parcelas">
          <h2 id="titulo-das-parcelas" class="text-xl font-semibold">Parcelas futuras</h2>
          <p class="mb-4 text-[13px] text-texto-suave">
            Quanto da sua parte já está comprometido nos próximos meses
          </p>
          <p v-if="semParcelas" :class="semDados">Nenhuma parcela futura.</p>
          <ul v-else class="flex flex-col gap-3">
            <li v-for="item in dados.parcelas" :key="item.mes">
              <LinhaDeBarra
                :rotulo="tituloDoMes(item.mes)"
                :valor="item.total"
                :escala="escalaDasParcelas"
                cor="bg-primaria"
              />
            </li>
          </ul>
        </section>
      </div>

      <section :class="[cartao, 'categorias']" aria-labelledby="titulo-das-categorias">
        <h2 id="titulo-das-categorias" class="text-xl font-semibold">Por categoria</h2>
        <p class="mb-4 text-[13px] text-texto-suave">
          Só a sua parte: {{ nomeDoMes(dados.mes) }} comparado com o mês anterior
        </p>
        <p v-if="!dados.categorias.length" :class="semDados">
          Nenhum gasto seu neste mês nem no anterior.
        </p>
        <ul v-else class="grid grid-cols-1 gap-x-8 gap-y-4 xl:grid-cols-2">
          <li v-for="item in dados.categorias" :key="item.categoria" class="categoria">
            <h3 class="mb-2 text-sm font-semibold break-words">{{ item.categoria }}</h3>
            <div class="flex flex-col gap-1">
              <LinhaDeBarra
                :rotulo="tituloDoMes(dados.mes)"
                :valor="item.atual"
                :escala="escalaDasCategorias"
                cor="bg-primaria"
              />
              <LinhaDeBarra
                :rotulo="tituloDoMes(mesVizinho(dados.mes, -1))"
                :valor="item.anterior"
                :escala="escalaDasCategorias"
                cor="bg-[#6e7977]"
              />
            </div>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
