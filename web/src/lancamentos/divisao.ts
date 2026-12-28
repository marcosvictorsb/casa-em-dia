import { dividir, formatarCentavos, type Divisao, type Pessoa } from '@financeiro/dominio'
import { computed, ref, type Ref } from 'vue'
import { nomeDe } from './textos'
import type { Membro } from './tipos'
import { lerReais, paraCampo } from './valores'

/** Parte em branco vale zero. */
const lerParte = (texto: string) => (texto.trim() ? lerReais(texto) : 0)

/** Estado do "Como dividir" de um formulário, com a prévia das partes. */
export function useDivisao(dados: {
  inicial?: Divisao
  valorTexto: Ref<string>
  /** Nulo enquanto não se sabe o percentual do mês. */
  percentual: Ref<number | null>
  semPercentual?: () => string
  membros: () => Membro[]
}) {
  const personalizado = dados.inicial?.tipo === 'personalizado' ? dados.inicial : null
  const tipo = ref<Divisao['tipo']>(dados.inicial?.tipo ?? 'proporcional')
  const parteDono = ref(personalizado ? paraCampo(personalizado.parteDono) : '')
  const parteOutra = ref(personalizado ? paraCampo(personalizado.parteOutra) : '')

  const divisao = computed<Divisao | null>(() => {
    if (tipo.value !== 'personalizado') return { tipo: tipo.value }
    const dono = lerParte(parteDono.value)
    const outra = lerParte(parteOutra.value)
    if (dono === null || outra === null) return null
    return { tipo: 'personalizado', parteDono: dono, parteOutra: outra }
  })

  const previa = computed<{ texto?: string; erro?: string }>(() => {
    const valor = lerReais(dados.valorTexto.value)
    if (!valor) return { texto: 'Informe o valor para ver a divisão' }
    if (!divisao.value) return { erro: 'Confira as partes. Use o formato 1.234,56' }
    const percentual = dados.percentual.value
    if (tipo.value === 'proporcional' && percentual === null) {
      return { texto: dados.semPercentual?.() }
    }
    try {
      const partes = dividir(valor, divisao.value, percentual ?? 0)
      const texto = (pessoa: Pessoa) =>
        `${nomeDe(dados.membros(), pessoa)} ${formatarCentavos(partes[pessoa])}`
      return { texto: `${texto('dono')}, ${texto('outra')}` }
    } catch (erro) {
      return { erro: (erro as Error).message }
    }
  })

  return { tipo, parteDono, parteOutra, divisao, previa }
}
