<script setup lang="ts">
import { ehPagamentoDeFatura, podeSerContaFixa } from '@financeiro/dominio'
import type { ErroDaApi } from '../api'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import BarraSuperior from '../componentes/BarraSuperior.vue'
import { botaoPrincipal, botaoSecundario } from '../componentes/botoes'
import EnvioDaFatura from '../componentes/EnvioDaFatura.vue'
import EstadoDaTela from '../componentes/EstadoDaTela.vue'
import IconeMaterial from '../componentes/IconeMaterial.vue'
import RevisaoDaFatura from '../componentes/RevisaoDaFatura.vue'
import { tituloDoMes } from '../lancamentos/textos'
import type {
  ItemEmRevisao,
  Membro,
  PreviaDaFatura,
  ResultadoDaImportacao,
} from '../lancamentos/tipos'
import { contaVinculada } from '../lancamentos/vinculo'
import { useCasa } from '../stores/casa'
import { useSessao } from '../stores/sessao'

const router = useRouter()
const sessao = useSessao()
const casa = useCasa()
const eu = computed(() => sessao.usuario?.pessoa ?? 'dono')

// O arquivo e os itens ficam só nesta tela: ao sair, são descartados com ela
const membros = ref<Membro[]>([])
const erroAoAbrir = ref('')

async function abrir() {
  erroAoAbrir.value = ''
  try {
    const pessoas = await sessao.pedirLogado<Membro[]>('/api/pessoas')
    if (!(await sessao.conferir())) return
    membros.value = pessoas
    casa.membros = pessoas
  } catch (falha) {
    erroAoAbrir.value = (falha as Error).message
  }
}

onMounted(abrir)

const { mes: mesAberto } = storeToRefs(casa)
const mes = ref(mesAberto.value)
const arquivo = shallowRef<File | null>(null)
/** Conteúdo lido do arquivo que está em revisão. */
const texto = ref('')
const previa = shallowRef<PreviaDaFatura | null>(null)
const itens = ref<ItemEmRevisao[]>([])
const resultado = shallowRef<ResultadoDaImportacao | null>(null)
const enviando = ref(false)
const erro = ref('')

const passo = computed(() => (resultado.value ? 'fim' : previa.value ? 'revisao' : 'envio'))

/** A API responde 1 MB com um texto genérico. */
const GRANDE_DEMAIS = 'O arquivo é grande demais. A fatura em CSV pode ter no máximo 500 mil caracteres.'

const mensagemDe = (falha: unknown) => {
  const { status, message } = falha as ErroDaApi
  return status === 413 ? GRANDE_DEMAIS : message
}

/** Lê o arquivo escolhido. Devolve nulo, com o erro na tela, se não servir. */
async function ler(escolhido: File) {
  let lido: string
  if (escolhido.size > 1_000_000) {
    erro.value = GRANDE_DEMAIS
    return null
  }
  try {
    lido = await escolhido.text()
  } catch {
    erro.value = 'Não foi possível ler o arquivo. Escolha-o de novo.'
    return null
  }
  if (lido.length > 500_000) erro.value = GRANDE_DEMAIS
  else if (!lido.trim()) erro.value = 'O arquivo está vazio.'
  else if (lido.includes('\uFFFD')) {
    erro.value = 'Não foi possível ler os acentos do arquivo. Salve o CSV em UTF-8 e envie de novo.'
  } else return lido
  return null
}

async function revisar() {
  if (enviando.value) return
  if (!arquivo.value) {
    erro.value = 'Escolha o arquivo CSV da fatura.'
    return
  }
  erro.value = ''
  enviando.value = true
  try {
    const lido = await ler(arquivo.value)
    if (lido === null) return
    const resposta = await sessao.pedirLogado<PreviaDaFatura>('/api/importacoes/previa', {
      metodo: 'POST',
      corpo: { mes: mes.value, texto: lido },
    })
    // Antes de mostrar: a resposta pode ser de outra conta que entrou em outra aba
    if (!(await sessao.conferir())) return
    texto.value = lido
    itens.value = resposta.itens.map((item) => ({
      ...item,
      incluir: !item.jaImportado && !ehPagamentoDeFatura(item),
      selecionado: false,
      contaFixaId:
        !item.jaImportado &&
        podeSerContaFixa(item) &&
        resposta.contasDoMes.some((conta) => conta.id === item.contaFixaSugerida)
          ? item.contaFixaSugerida
          : null,
    }))
    casa.percentualDono = resposta.percentualDono
    previa.value = resposta
  } catch (falha) {
    erro.value = mensagemDe(falha)
  } finally {
    enviando.value = false
  }
}

async function confirmar() {
  if (enviando.value || !previa.value || !itens.value.some((item) => item.incluir)) return
  erro.value = ''
  enviando.value = true
  try {
    resultado.value = await sessao.pedirLogado<ResultadoDaImportacao>('/api/importacoes', {
      metodo: 'POST',
      corpo: {
        mes: previa.value.mes,
        texto: texto.value,
        itens: itens.value.map((item) => {
          const { chave, incluir, divisao } = item
          const contaFixaId = contaVinculada(item)
          return { chave, incluir, divisao, ...(contaFixaId !== null && { contaFixaId }) }
        }),
      },
    })
    descartar()
  } catch (falha) {
    erro.value = mensagemDe(falha)
  } finally {
    enviando.value = false
  }
}

/** Solta o conteúdo da fatura, que não precisa continuar na tela. */
function descartar() {
  texto.value = ''
  previa.value = null
  itens.value = []
}

function voltar() {
  erro.value = ''
  descartar()
}

function recomecar() {
  arquivo.value = null
  resultado.value = null
  erro.value = ''
}

function verLancamentos() {
  if (resultado.value) mesAberto.value = resultado.value.mes
  router.push('/lancamentos')
}

const plural = (quantos: number, um: string, varios: string) =>
  `${quantos} ${quantos === 1 ? um : varios}`

const passos = computed(() => [
  { nome: '1. Escolher mês e arquivo', atual: passo.value === 'envio' },
  { nome: '2. Revisar itens', atual: passo.value === 'revisao' },
])
</script>

<template>
  <!-- Na revisão o título rola junto, para sobrar tela para os itens -->
  <BarraSuperior
    :titulo="passo === 'revisao' ? 'Revisar itens' : 'Importar fatura (CSV)'"
    :solta="passo === 'revisao'"
  >
    <button
      v-if="passo === 'revisao'"
      type="button"
      :class="[botaoSecundario, 'voltar']"
      :disabled="enviando"
      @click="voltar"
    >
      <IconeMaterial nome="arrow_back" />
      Voltar
    </button>
    <p v-if="previa" class="text-[13px] text-texto-suave">
      Fatura de {{ tituloDoMes(previa.mes) }} ·
      {{ plural(previa.itens.length, 'item encontrado', 'itens encontrados') }}
    </p>
    <template #acao>
      <ol v-if="passo !== 'fim'" class="flex gap-2 text-xs font-semibold max-md:hidden">
        <li
          v-for="item in passos"
          :key="item.nome"
          class="rounded-full px-4 py-1"
          :class="item.atual ? 'bg-primaria-suave text-primaria-texto' : 'bg-fundo-suave'"
          :aria-current="item.atual ? 'step' : undefined"
        >
          {{ item.nome }}
        </li>
      </ol>
    </template>
  </BarraSuperior>

  <div v-if="erroAoAbrir || !membros.length" class="p-4 md:p-8">
    <EstadoDaTela :erro="erroAoAbrir" carregando="Carregando..." @tentar="abrir" />
  </div>

  <EnvioDaFatura
    v-else-if="passo === 'envio'"
    v-model:mes="mes"
    v-model:arquivo="arquivo"
    v-model:erro="erro"
    :eu="eu"
    :membros="membros"
    :enviando="enviando"
    @continuar="revisar"
    @cancelar="router.push('/lancamentos')"
  />

  <RevisaoDaFatura
    v-else-if="previa"
    v-model="itens"
    :percentual-dono="previa.percentualDono"
    :ignorados="previa.ignorados"
    :contas="previa.contasDoMes"
    :eu="eu"
    :membros="membros"
    :enviando="enviando"
    :erro="erro"
    @confirmar="confirmar"
  />

  <div v-else-if="resultado" class="p-4 md:p-8">
    <section class="resultado mx-auto max-w-xl rounded-2xl border border-borda bg-white p-5 md:p-8">
      <div role="status">
        <IconeMaterial nome="check_circle" class="!size-10 text-sucesso" />
        <h2 class="mt-2 text-2xl font-semibold">
          {{
            resultado.importados
              ? plural(resultado.importados, 'item importado', 'itens importados')
              : 'Nenhum item novo importado'
          }}
        </h2>
        <p class="mt-1 text-sm text-texto-suave">Fatura de {{ tituloDoMes(resultado.mes) }}.</p>
        <p v-if="resultado.vinculados" class="vinculados mt-1 text-sm text-texto-suave">
          {{
            plural(
              resultado.vinculados,
              'item foi vinculado a uma conta fixa e não conta duas vezes',
              'itens foram vinculados a contas fixas e não contam duas vezes',
            )
          }}.
        </p>
        <p v-if="resultado.jaImportados" class="mt-1 text-sm text-texto-suave">
          {{
            plural(
              resultado.jaImportados,
              'item já tinha sido importado e não foi duplicado',
              'itens já tinham sido importados e não foram duplicados',
            )
          }}.
        </p>
      </div>
      <div class="mt-6 flex justify-end gap-3 max-md:flex-col-reverse">
        <button type="button" :class="[botaoSecundario, 'outra-fatura']" @click="recomecar">
          Importar outra fatura
        </button>
        <button type="button" :class="[botaoPrincipal, 'ver-lancamentos']" @click="verLancamentos">
          Ver lançamentos
        </button>
      </div>
    </section>
  </div>
</template>
