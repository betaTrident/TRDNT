import type { SupabaseClient } from '@supabase/supabase-js'

import type { ProductWriteInput } from '@/lib/schemas/catalog.schema'
import type { Database } from '@/types/database.types'

type DbClient = SupabaseClient<Database>

export type CreatedProductRecord = {
  id: string
  name: string
  sku: string
  variant_id: string
  variant_sku: string
}

export async function createProductWithVariant(
  client: DbClient,
  input: ProductWriteInput,
  options?: { includeCost?: boolean; performedBy?: string | null }
): Promise<CreatedProductRecord> {
  const includeCost = options?.includeCost ?? false
  const performedBy = options?.performedBy ?? null
  const variantSku = input.variant_sku?.trim() || `${input.sku}-STD`

  const productInsert: Database['public']['Tables']['products']['Insert'] = {
    name: input.name,
    sku: input.sku,
    category_id: input.category_id,
    uom_id: input.uom_id,
    tax_rate_id: input.tax_rate_id,
    selling_price: input.selling_price,
    brand_id: input.brand_id ?? null,
    description: input.description?.trim() || null,
    part_number: input.part_number?.trim() || null,
  }

  if (includeCost && input.cost_price !== undefined) {
    productInsert.cost_price = input.cost_price
  }

  const { data: product, error: productError } = await client
    .from('products')
    .insert(productInsert)
    .select('id, name, sku')
    .single()

  if (productError || !product) {
    throw new Error(productError?.message ?? 'Unable to create product')
  }

  const { data: variant, error: variantError } = await client
    .from('product_variants')
    .insert({
      product_id: product.id,
      variant_sku: variantSku,
      selling_price: input.selling_price,
    })
    .select('id, variant_sku')
    .single()

  if (variantError || !variant) {
    throw new Error(variantError?.message ?? 'Unable to create product variant')
  }

  const barcode = input.barcode?.trim()
  if (barcode) {
    const { error: barcodeError } = await client.from('product_barcodes').insert({
      product_variant_id: variant.id,
      barcode,
      is_primary: true,
    })

    if (barcodeError) {
      throw new Error(barcodeError.message)
    }
  }

  if (input.initial_qty && input.initial_qty > 0) {
    if (!performedBy) {
      throw new Error('Performed by user is required for initial stock')
    }

    const warehouseId = await resolveDefaultWarehouseId(client)
    if (!warehouseId) {
      throw new Error('No default warehouse configured for initial stock')
    }

    const { error: adjustError } = await client.rpc('adjust_stock', {
      _variant_id: variant.id,
      _warehouse_id: warehouseId,
      _qty_change: input.initial_qty,
      _reason: 'Initial stock on product create',
      _performed_by: performedBy,
    })

    if (adjustError) {
      throw new Error(adjustError.message)
    }
  }

  return {
    id: product.id,
    name: product.name,
    sku: product.sku,
    variant_id: variant.id,
    variant_sku: variant.variant_sku,
  }
}

async function resolveDefaultWarehouseId(client: DbClient): Promise<string | null> {
  const { data, error } = await client
    .from('warehouses')
    .select('id')
    .eq('is_default', true)
    .eq('is_active', true)
    .eq('is_pos_location', true)
    .maybeSingle()

  if (error) {
    throw new Error(error.message)
  }

  return data?.id ?? null
}
