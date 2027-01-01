import { z } from 'zod'

export const mesDeReferencia = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/)
export const MENSAGEM_DO_MES = 'Informe o mês no formato AAAA-MM'

/** Mês de referência (AAAA-MM) do instante, no horário de São Paulo. */
export function mesEmSaoPaulo(instante: Date): string {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(instante)
  const parte = (tipo: 'year' | 'month') => partes.find((p) => p.type === tipo)!.value
  return `${parte('year')}-${parte('month')}`
}

/** Dia (AAAA-MM-DD) do instante, no horário de São Paulo. */
export function diaEmSaoPaulo(instante: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(instante)
}

/** Meses de `inicio` até `fim`, incluindo os dois. Vazio se o início é depois do fim. */
export function mesesEntre(inicio: string, fim: string): string[] {
  const meses: string[] = []
  for (let mes = inicio; mes <= fim; mes = somarMeses(mes, 1)) meses.push(mes)
  return meses
}

export function somarMeses(mes: string, quantos: number): string {
  const [ano, numero] = mes.split('-').map(Number) as [number, number]
  return new Date(Date.UTC(ano, numero - 1 + quantos, 1)).toISOString().slice(0, 7)
}

/** O dia dentro do mês, limitado ao último dia dele. */
export function diaNoMes(mes: string, dia: number): Date {
  const [ano, numero] = mes.split('-').map(Number) as [number, number]
  const ultimo = new Date(Date.UTC(ano, numero, 0)).getUTCDate()
  return new Date(Date.UTC(ano, numero - 1, Math.min(dia, ultimo)))
}
