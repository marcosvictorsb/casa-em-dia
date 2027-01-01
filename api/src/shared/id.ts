import { MAXIMO } from '@shared/limites'

/** Id como chegou na URL, ou nulo se não pode existir no banco. */
export function idDaUrl(texto: unknown): number | null {
  const id = Number(texto)
  return Number.isInteger(id) && id > 0 && id <= MAXIMO ? id : null
}
