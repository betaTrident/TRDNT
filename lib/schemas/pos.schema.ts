import { z } from 'zod'

export const verifyPinSchema = z.object({
  pin: z.string().regex(/^\d{4,6}$/, 'PIN must be 4–6 digits'),
  cart_hash: z.string().min(8, 'cart_hash must be at least 8 characters'),
  context: z.enum(['discount']).optional(),
})

export type VerifyPinFormValues = z.infer<typeof verifyPinSchema>
