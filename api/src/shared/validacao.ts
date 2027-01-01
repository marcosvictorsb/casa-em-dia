import type { z } from 'zod'

/** Nomes dos campos recusados, no formato que as telas esperam. */
export function camposComErro(erro: z.ZodError) {
  return [...new Set(erro.issues.map((problema) => problema.path.join('.')))]
}
