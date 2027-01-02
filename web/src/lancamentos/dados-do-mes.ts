import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { useCasa } from '../stores/casa'
import { useSessao } from '../stores/sessao'
import type { Membro } from './tipos'

/**
 * Carrega o que uma tela mostra do mês aberto, junto com os nomes da casa.
 * Os dados ficam só na tela: ao sair, são descartados com ela.
 */
export function useDadosDoMes<T extends { mes: string; percentualDono?: number }>(
  buscar: (mes: string) => Promise<T>,
) {
  const sessao = useSessao()
  const casa = useCasa()
  const { mes } = storeToRefs(casa)
  // Depois de um 401 a tela ainda existe por um instante, sem usuário
  const eu = computed(() => sessao.usuario?.pessoa ?? 'dono')

  const membros = ref<Membro[]>([])
  const dados = shallowRef<T | null>(null)
  const erro = ref('')
  let ultimoPedido = 0

  async function carregar() {
    const pedido = ++ultimoPedido
    const mesPedido = mes.value
    erro.value = ''
    // Ao trocar de mês, nada do anterior continua na tela
    if (dados.value?.mes !== mesPedido) dados.value = null
    try {
      if (!membros.value.length) {
        membros.value = await sessao.pedirLogado<Membro[]>('/api/pessoas')
        casa.membros = membros.value
      }
      const resposta = await buscar(mesPedido)
      // Antes de mostrar: a resposta pode ser de outra conta que entrou em outra aba
      if (!(await sessao.conferir())) return
      // Resposta de um mês que já não está na tela é ignorada
      if (pedido !== ultimoPedido) return
      dados.value = resposta
      // Sem percentual na resposta, o menu não mostra o de outro mês
      casa.percentualDono = resposta.percentualDono ?? null
    } catch (falha) {
      if (pedido !== ultimoPedido) return
      dados.value = null
      erro.value = (falha as Error).message
    }
  }

  onMounted(carregar)
  watch(mes, carregar)

  /** Recarrega, indo para o mês em que o gasto foi parar. */
  function gastoSalvo({ mes: mesDoGasto }: { mes: string }) {
    if (mesDoGasto === mes.value) carregar()
    else mes.value = mesDoGasto
  }

  return { mes, eu, membros, dados, erro, carregar, gastoSalvo }
}
