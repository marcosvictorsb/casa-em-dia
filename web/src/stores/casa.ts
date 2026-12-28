import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import type { Membro } from '../lancamentos/tipos'
import { useSessao } from './sessao'

/** O que o menu mostra sobre a casa, preenchido pela tela que carregou os dados. */
export const useCasa = defineStore('casa', () => {
  const sessao = useSessao()
  const membros = ref<Membro[]>([])
  const percentualDono = ref<number | null>(null)

  watch(
    () => sessao.usuario?.email,
    () => {
      membros.value = []
      percentualDono.value = null
    },
  )

  return { membros, percentualDono }
})
