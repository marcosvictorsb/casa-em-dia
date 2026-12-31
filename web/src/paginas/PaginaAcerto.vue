<script setup lang="ts">
import { blocosDoAcerto, formatarCentavos, type Pessoa } from '@financeiro/dominio'
import { computed, ref, watch } from 'vue'
import AvisoDePrevisao from '../componentes/AvisoDePrevisao.vue'
import BarraSuperior from '../componentes/BarraSuperior.vue'
import BlocosDoAcerto from '../componentes/BlocosDoAcerto.vue'
import BotaoNovoGasto from '../componentes/BotaoNovoGasto.vue'
import { botaoPrincipal, botaoSecundario } from '../componentes/botoes'
import EstadoDaTela from '../componentes/EstadoDaTela.vue'
import IconeMaterial from '../componentes/IconeMaterial.vue'
import JanelaDeConfirmacao from '../componentes/JanelaDeConfirmacao.vue'
import JanelaDePagamento from '../componentes/JanelaDePagamento.vue'
import SeletorDeMes from '../componentes/SeletorDeMes.vue'
import SeloDaPessoa from '../componentes/SeloDaPessoa.vue'
import SituacaoDoAcerto from '../componentes/SituacaoDoAcerto.vue'
import { useDadosDoMes } from '../lancamentos/dados-do-mes'
import {
  dataCompleta,
  explicacaoDoSaldo,
  fraseDoSaldo,
  nomeDe,
  nomeDoMes,
  outraPessoa,
  textoDoAbatimento,
} from '../lancamentos/textos'
import type { PagamentoDoAcerto, ResumoDoMes } from '../lancamentos/tipos'
import { useSessao } from '../stores/sessao'

const sessao = useSessao()
const { mes, eu, membros, dados, erro, carregar, gastoSalvo } = useDadosDoMes((pedido) =>
  sessao.pedirLogado<ResumoDoMes>(`/api/resumo?mes=${pedido}`),
)

const nome = (pessoa: Pessoa) => nomeDe(membros.value, pessoa)

/** Linhas do quadro "Resumo da conta". */
const conta = computed(() => {
  if (!dados.value) return []
  const [fixas, outros, abatimento] = blocosDoAcerto(
    dados.value.acerto.itens,
    dados.value.acerto.de ?? 'outra',
  )
  return [
    { rotulo: 'Contas fixas', texto: formatarCentavos(fixas!.total) },
    { rotulo: 'Outros gastos', texto: formatarCentavos(outros!.total) },
    { rotulo: 'Abatimento', texto: textoDoAbatimento(abatimento!.total) },
  ]
})

const pagando = ref<'total' | 'parcial' | null>(null)
const paraDesfazer = ref<PagamentoDoAcerto | null>(null)
const aviso = ref('')

watch(mes, () => (aviso.value = ''))

function recarregar(mensagem = '') {
  pagando.value = null
  paraDesfazer.value = null
  aviso.value = mensagem
  carregar()
}

const desfazer = () =>
  sessao.pedirLogado(`/api/acerto/pagamentos/${paraDesfazer.value!.id}`, { metodo: 'DELETE' })

const cartao = 'rounded-2xl border border-borda bg-white'
</script>

<template>
  <BarraSuperior titulo="Acerto do mês">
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

  <div class="flex flex-col gap-4 p-4 max-md:pb-24 md:gap-6 md:p-8">
    <p v-if="aviso" class="aviso rounded-xl bg-aviso-suave px-4 py-3 text-sm" role="alert">
      {{ aviso }}
    </p>

    <EstadoDaTela
      v-if="erro || !dados"
      :erro="erro"
      carregando="Carregando acerto..."
      @tentar="carregar"
    />

    <template v-else>
      <AvisoDePrevisao v-if="dados.previsao" :mes="dados.mes" />

      <section :class="[cartao, 'destaque p-4 md:p-8']">
        <div class="flex flex-wrap items-start justify-between gap-6">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <SituacaoDoAcerto :resumo="dados" />
              <span v-if="dados.saldo.de" class="inline-flex items-center gap-1">
                <SeloDaPessoa :pessoa="dados.saldo.de">{{ nome(dados.saldo.de) }}</SeloDaPessoa>
                <IconeMaterial nome="arrow_forward" />
                <span class="sr-only">passa para</span>
                <SeloDaPessoa :pessoa="dados.saldo.para!">{{ nome(dados.saldo.para!) }}</SeloDaPessoa>
              </span>
            </div>
            <p class="frase my-3 font-titulo text-3xl font-bold tabular-nums md:text-4xl">
              {{
                !dados.saldo.quitado
                  ? fraseDoSaldo(dados.saldo, eu, membros, dados.previsao)
                  : dados.pagamentos.length
                    ? 'Acerto quitado'
                    : 'Nada a acertar'
              }}
            </p>
            <p class="explicacao text-sm text-texto-suave">
              {{ explicacaoDoSaldo(dados, membros) }}
            </p>
          </div>
          <div class="w-full rounded-xl border border-borda bg-fundo-suave p-4 text-[13px] md:w-72 md:p-6">
            <h2 class="mb-2 font-sans text-xs font-semibold text-texto-suave">Resumo da conta</h2>
            <dl class="tabular-nums">
              <div v-for="linha in conta" :key="linha.rotulo" class="flex justify-between gap-4">
                <dt class="text-texto-suave">{{ linha.rotulo }}</dt>
                <dd>{{ linha.texto }}</dd>
              </div>
              <div
                class="valor-do-acerto mt-2 flex justify-between gap-4 border-t border-borda pt-2 text-sm font-semibold"
              >
                <dt>{{ dados.previsao ? 'Acerto previsto' : 'Acerto do mês' }}</dt>
                <dd>{{ formatarCentavos(dados.acerto.valor) }}</dd>
              </div>
            </dl>
          </div>
        </div>

        <p
          v-if="dados.previsao"
          class="sem-pagamento mt-6 border-t border-borda pt-4 text-sm text-texto-suave"
        >
          O pagamento poderá ser marcado quando {{ nomeDoMes(dados.mes) }} chegar.
        </p>
        <div v-else-if="!dados.saldo.quitado" class="mt-6 border-t border-borda pt-4">
          <div v-if="dados.podeMarcarComoPago" class="flex flex-wrap gap-4">
            <button type="button" :class="[botaoPrincipal, 'pagar-tudo max-md:w-full']" @click="pagando = 'total'">
              <IconeMaterial nome="check_circle" class="!size-5" />
              Marcar como pago
            </button>
            <button
              type="button"
              :class="[botaoSecundario, 'pagar-parte max-md:w-full']"
              @click="pagando = 'parcial'"
            >
              <IconeMaterial nome="payments" class="!size-5" />
              Pagamento parcial
            </button>
          </div>
          <p v-else class="text-sm text-texto-suave">
            Quem recebe é que marca como pago: depois que o dinheiro chegar,
            {{ nome(outraPessoa(eu)) }} registra aqui.
          </p>
        </div>
      </section>

      <section class="flex flex-col gap-4">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 class="text-xl font-semibold">
            Como chegamos nesse valor{{ dados.previsao ? ' (previsão)' : '' }}
          </h2>
          <p class="text-[13px] text-texto-suave">Clique em cada bloco para ver os itens</p>
        </div>
        <p
          v-if="!dados.acerto.itens.length"
          :class="[cartao, 'p-10 text-center text-texto-suave']"
        >
          Nenhum gasto dividido em {{ nomeDoMes(dados.mes) }}.
        </p>
        <BlocosDoAcerto v-else :key="dados.mes" :resumo="dados" :eu="eu" :membros="membros" />
      </section>

      <section
        v-if="!dados.previsao || dados.pagamentos.length"
        class="historico flex flex-col gap-4"
      >
        <h2 class="text-xl font-semibold">Pagamentos de {{ nomeDoMes(dados.mes) }}</h2>
        <p v-if="!dados.pagamentos.length" :class="[cartao, 'p-6 text-sm text-texto-suave']">
          Nenhum pagamento registrado neste mês.
        </p>
        <div v-else :class="[cartao, 'px-4 py-2 md:px-6']">
          <table class="w-full text-sm max-md:block" role="table">
            <thead
              class="border-b border-borda text-left text-xs text-texto-suave max-md:sr-only"
              role="rowgroup"
            >
              <tr role="row">
                <th role="columnheader" class="py-2 font-semibold">Data</th>
                <th role="columnheader" class="py-2 font-semibold">Quem passou</th>
                <th role="columnheader" class="py-2 text-right font-semibold">Valor</th>
                <th role="columnheader" class="py-2 text-right font-semibold"><span class="sr-only">Ações</span></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-borda max-md:block" role="rowgroup">
              <tr
                v-for="pagamento in dados.pagamentos"
                :key="pagamento.id"
                role="row"
                class="max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center max-md:gap-x-3 max-md:gap-y-1 max-md:py-3"
              >
                <td
                  role="cell"
                  class="py-3 tabular-nums max-md:col-start-1 max-md:row-start-2 max-md:p-0 max-md:text-texto-suave"
                >
                  {{ dataCompleta(pagamento.data) }}
                </td>
                <td role="cell" class="py-3 max-md:col-start-1 max-md:row-start-1 max-md:p-0">
                  {{ nome(pagamento.de) }} para {{ nome(outraPessoa(pagamento.de)) }}
                </td>
                <td
                  role="cell"
                  class="py-3 text-right font-semibold tabular-nums max-md:col-start-2 max-md:row-start-1 max-md:p-0"
                >
                  {{ formatarCentavos(pagamento.valor) }}
                </td>
                <td
                  role="cell"
                  class="h-14 py-2 text-right max-md:col-start-2 max-md:row-start-2 max-md:h-auto max-md:p-0"
                >
                  <button
                    v-if="pagamento.podeDesfazer"
                    type="button"
                    :class="[botaoSecundario, 'desfazer']"
                    @click="paraDesfazer = pagamento"
                  >
                    Desfazer
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>

  <JanelaDePagamento
    v-if="pagando && dados && !dados.previsao && dados.saldo.de"
    :mes="dados.mes"
    :falta="dados.saldo.falta"
    :parcial="pagando === 'parcial'"
    :pagante="nome(dados.saldo.de)"
    @fechar="pagando = null"
    @registrado="recarregar()"
    @desatualizado="recarregar"
  />

  <JanelaDeConfirmacao
    v-if="paraDesfazer"
    titulo="Desfazer pagamento?"
    rotulo="Desfazer"
    :acao="desfazer"
    @fechar="paraDesfazer = null"
    @feito="recarregar()"
    @desatualizado="recarregar"
  >
    O pagamento de {{ formatarCentavos(paraDesfazer.valor) }} em
    {{ dataCompleta(paraDesfazer.data) }} será apagado e o valor volta a ficar pendente.
  </JanelaDeConfirmacao>
</template>
