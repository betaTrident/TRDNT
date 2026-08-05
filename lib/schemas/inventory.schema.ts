import { z } from 'zod'

export const stockAdjustSchema = z.object({
  variant_id: z.string().uuid('Variant is required'),
  warehouse_id: z.string().uuid('Warehouse is required'),
  qty_change: z
    .number({ invalid_type_error: 'Quantity change is required' })
    .refine((value) => value !== 0, { message: 'Quantity change cannot be zero' }),
  reason: z.string().min(1, 'Reason is required').max(500),
})

export type StockAdjustInput = z.infer<typeof stockAdjustSchema>
