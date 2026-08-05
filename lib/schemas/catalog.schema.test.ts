import { describe, expect, it } from 'vitest'

import {
  categorySchema,
  productWriteSchema,
} from '@/lib/schemas/catalog.schema'

const validProduct = {
  name: 'Brake Pad',
  sku: 'BP-001',
  category_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  uom_id: 'b1eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
  tax_rate_id: 'c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
  selling_price: 499.99,
}

describe('catalog.schema', () => {
  it('parses a valid product write payload', () => {
    const result = productWriteSchema.safeParse(validProduct)

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.sku).toBe('BP-001')
      expect(result.data.selling_price).toBe(499.99)
    }
  })

  it('rejects product write payload missing required fields', () => {
    const result = productWriteSchema.safeParse({
      name: 'Brake Pad',
      sku: '',
    })

    expect(result.success).toBe(false)
  })

  it('parses category dialog values', () => {
    const result = categorySchema.safeParse({
      name: 'Engine Parts',
      description: 'Filters, gaskets, belts',
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.name).toBe('Engine Parts')
    }
  })
})
