import { z } from 'zod'

const uuidSchema = z.string().uuid()

export const categoryWriteSchema = z.object({
  name: z.string().min(1, 'Category name is required').max(120),
  description: z.string().max(500).optional().or(z.literal('')),
  parent_id: uuidSchema.optional().nullable(),
})

export const brandWriteSchema = z.object({
  name: z.string().min(1, 'Brand name is required').max(120),
})

/** Dialog / form shape for category create & edit */
export const categorySchema = z.object({
  id: uuidSchema.optional(),
  name: z.string().min(1, 'Category name is required').max(120),
  description: z.string().max(500).optional().or(z.literal('')),
  parent_id: uuidSchema.optional().nullable(),
})

export const productWriteSchema = z.object({
  name: z.string().min(1, 'Product name is required').max(200),
  sku: z.string().min(1, 'SKU is required').max(64),
  category_id: uuidSchema,
  uom_id: uuidSchema,
  tax_rate_id: uuidSchema,
  brand_id: uuidSchema.optional().nullable(),
  selling_price: z.coerce.number().nonnegative('Selling price must be ≥ 0'),
  cost_price: z.coerce.number().nonnegative('Cost price must be ≥ 0').optional(),
  description: z.string().max(2000).optional().or(z.literal('')),
  part_number: z.string().max(64).optional().or(z.literal('')),
  variant_sku: z.string().max(64).optional().or(z.literal('')),
  barcode: z.string().max(64).optional().or(z.literal('')),
  initial_qty: z.coerce.number().nonnegative().optional(),
})

export const productUpdateSchema = productWriteSchema
  .partial()
  .extend({
    id: uuidSchema,
    is_active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 1, {
    message: 'At least one field is required',
  })

export type CategoryWriteInput = z.infer<typeof categoryWriteSchema>
export type BrandWriteInput = z.infer<typeof brandWriteSchema>
export type CategoryFormValues = z.infer<typeof categorySchema>
export type ProductWriteInput = z.infer<typeof productWriteSchema>
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>
