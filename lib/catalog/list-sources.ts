import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/types/database.types'

type DbClient = SupabaseClient<Database>

export const PRODUCT_LIST_SELECT = `
  *,
  category:categories(id, name),
  brand:brands(id, name),
  tax_rate:tax_rates(id, code, rate, treatment),
  product_variants(
    id,
    variant_sku,
    attributes,
    selling_price,
    is_active,
    inventory_stock(qty_on_hand, qty_reserved, avg_cost),
    product_barcodes(barcode)
  )
`

export const OFFLINE_PRODUCT_SELECT = `
  id, name, sku, selling_price, category_id,
  product_variants(
    id,
    variant_sku,
    selling_price,
    inventory_stock(qty_on_hand),
    product_barcodes(barcode)
  )
`

let productsListSource: 'products_with_cost_guard' | 'products' | null = null
let stockListSource: 'inventory_stock_list' | 'inventory_stock' | null = null

function isMissingRelationError(error: { code?: string; message?: string }): boolean {
  if (error.code === '42P01' || error.code === 'PGRST205') {
    return true
  }

  return Boolean(
    error.message?.includes('does not exist') ||
      error.message?.includes('Could not find the table')
  )
}

export async function resolveProductsListSource(
  client: DbClient
): Promise<'products_with_cost_guard' | 'products'> {
  if (productsListSource) {
    return productsListSource
  }

  const probe = await client.from('products_with_cost_guard').select('id').limit(1)

  productsListSource = !probe.error || !isMissingRelationError(probe.error)
    ? 'products_with_cost_guard'
    : 'products'

  return productsListSource
}

export async function resolveStockListSource(
  client: DbClient
): Promise<'inventory_stock_list' | 'inventory_stock'> {
  if (stockListSource) {
    return stockListSource
  }

  const probe = await client.from('inventory_stock_list').select('id').limit(1)

  stockListSource = !probe.error || !isMissingRelationError(probe.error)
    ? 'inventory_stock_list'
    : 'inventory_stock'

  return stockListSource
}

export type ProductListQueryParams = {
  search?: string
  category_id?: string
  from: number
  to: number
}

export async function queryProductList(
  client: DbClient,
  params: ProductListQueryParams
) {
  const source = await resolveProductsListSource(client)

  if (source === 'products_with_cost_guard') {
    let query = client
      .from('products_with_cost_guard')
      .select(PRODUCT_LIST_SELECT, { count: 'exact' })
      .is('deleted_at', null)
      .eq('is_active', true)
      .order('name')
      .range(params.from, params.to)

    if (params.search?.trim()) {
      query = query.ilike('name', `%${params.search.trim()}%`)
    }

    if (params.category_id) {
      query = query.eq('category_id', params.category_id)
    }

    return query
  }

  let query = client
    .from('products')
    .select(PRODUCT_LIST_SELECT, { count: 'exact' })
    .is('deleted_at', null)
    .eq('is_active', true)
    .order('name')
    .range(params.from, params.to)

  if (params.search?.trim()) {
    query = query.ilike('name', `%${params.search.trim()}%`)
  }

  if (params.category_id) {
    query = query.eq('category_id', params.category_id)
  }

  return query
}

const STOCK_VIEW_SELECT = `
  id,
  product_variant_id,
  warehouse_id,
  qty_on_hand,
  qty_reserved,
  avg_cost,
  product_name,
  product_sku,
  variant_sku,
  warehouse_name
`

const STOCK_TABLE_SELECT = `
  id,
  product_variant_id,
  warehouse_id,
  qty_on_hand,
  qty_reserved,
  avg_cost,
  product_variant:product_variants(
    variant_sku,
    product:products(name, sku)
  ),
  warehouse:warehouses(name)
`

export type StockListQueryParams = {
  search?: string
  warehouse_id?: string
  from: number
  to: number
}

export async function queryStockList(
  client: DbClient,
  params: StockListQueryParams
) {
  const source = await resolveStockListSource(client)

  if (source === 'inventory_stock_list') {
    let query = client
      .from('inventory_stock_list')
      .select(STOCK_VIEW_SELECT, { count: 'exact' })
      .order('product_name', { ascending: true, nullsFirst: false })
      .range(params.from, params.to)

    if (params.warehouse_id) {
      query = query.eq('warehouse_id', params.warehouse_id)
    }

    if (params.search?.trim()) {
      const term = `%${params.search.trim()}%`
      query = query.or(
        `product_name.ilike.${term},product_sku.ilike.${term},variant_sku.ilike.${term}`
      )
    }

    return { source, result: await query }
  }

  let query = client
    .from('inventory_stock')
    .select(STOCK_TABLE_SELECT, { count: 'exact' })
    .order('updated_at', { ascending: false })
    .range(params.from, params.to)

  if (params.warehouse_id) {
    query = query.eq('warehouse_id', params.warehouse_id)
  }

  return { source, result: await query }
}
