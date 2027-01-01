import { z } from 'zod'

// Só digitado. Calcular pelos salários deixaria o dono descobrir o da outra pessoa,
// repetindo o cálculo com valores diferentes do seu
export const definirPercentualSchema = z.strictObject({
  percentualDono: z.int().min(0).max(10000),
})
