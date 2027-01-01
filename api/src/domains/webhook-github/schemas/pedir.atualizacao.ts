import { z } from 'zod'

export const pushSchema = z.object({ ref: z.string(), deleted: z.boolean().optional() })
