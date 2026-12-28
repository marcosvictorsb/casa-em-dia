import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { hoje } from '../lancamentos/textos'
import type { Membro } from '../lancamentos/tipos'
import { useSessao } from './sessao'

/**
 * O que o menu mostra sobre a casa, preenchido pela tela que carregou os dados,
 * e o mês aberto, que as telas compartilham.
 */
export const useCasa = defineStore('casa', () => {
  const sessao = useSessao()
  const membros = ref<Membro[]>([])
  const percentualDono = ref<number | null>(null)

  const mes = ref(hoje().slice(0, 7))

  watch(
    () => sessao.usuario?.email,
    () => {
      membros.value = []
      percentualDono.value = null
      mes.value = hoje().slice(0, 7)
    },
  )

  return { membros, percentualDono, mes }
})
