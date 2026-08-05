import { createClient } from '@/lib/supabase/client'
import { queryProductList } from '@/lib/catalog/list-sources'
import type { ProductWriteInput } from '@/lib/schemas/catalog.schema'
import type { Database } from '@/types/database.types'

type BrandRow = Database['public']['Tables']['brands']['Row']
type CategoryRow = Database['public']['Tables']['categories']['Row']
type TaxRateRow = Database['public']['Tables']['tax_rates']['Row']
type UomRow = Database['public']['Tables']['units_of_measure']['Row']

export type ProductListParams = {
  search?: string
  category_id?: string
  page?: number
  limit?: number
}

export type ProductListItem =
  Database['public']['Views']['products_with_cost_guard']['Row'] & {
    category?: Pick<CategoryRow, 'id' | 'name'> | null
    brand?: Pick<BrandRow, 'id' | 'name'> | null
    tax_rate?: Pick<TaxRateRow, 'id' | 'code' | 'rate' | 'treatment'> | null
    product_variants?: Array<{
      id: string
      variant_sku: string
      selling_price: number | null
      is_active: boolean
      inventory_stock?: Array<{
        qty_on_hand: number
        qty_reserved: number
        avg_cost: number | null
      }>
      product_barcodes?: Array<{ barcode: string }>
    }>
    product_barcodes?: Array<{ barcode: string }>
  }

export type ProductListResult = {
  data: ProductListItem[]
  total: number
}

type ApiError = { error?: string }

async function parseJson<T>(response: Response): Promise<T & ApiError> {
  return (await response.json()) as T & ApiError
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  })

  const payload = await parseJson<T>(response)

  if (!response.ok) {
    throw new Error(payload.error ?? 'Request failed')
  }

  return payload
}

export async function getProducts(
  params: ProductListParams = {}
): Promise<ProductListResult> {
  const supabase = createClient()
  const page = params.page ?? 1
  const limit = params.limit ?? 20
  const from = (page - 1) * limit
  const to = from + limit - 1

  const { data, error, count } = await queryProductList(supabase, {
    search: params.search,
    category_id: params.category_id,
    from,
    to,
  })

  if (error) {
    throw error
  }

  return {
    data: (data ?? []) as ProductListItem[],
    total: count ?? 0,
  }
}

export async function getCategories(): Promise<CategoryRow[]> {
  const supabase = createClient()

  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .is('deleted_at', null)
    .eq('is_active', true)
    .order('sort_order')
    .order('name')

  if (error) {
    throw error
  }

  return data ?? []
}

export async function getTaxRates(): Promise<TaxRateRow[]> {
  const supabase = createClient()

  const { data, error } = await supabase
    .from('tax_rates')
    .select('*')
    .is('deleted_at', null)
    .eq('is_active', true)
    .order('name')

  if (error) {
    throw error
  }

  return data ?? []
}

export async function getBrands(): Promise<BrandRow[]> {
  const supabase = createClient()

  const { data, error } = await supabase
    .from('brands')
    .select('*')
    .is('deleted_at', null)
    .eq('is_active', true)
    .order('name')

  if (error) {
    throw error
  }

  return data ?? []
}

export async function getUoms(): Promise<UomRow[]> {
  const supabase = createClient()

  const { data, error } = await supabase
    .from('units_of_measure')
    .select('*')
    .is('deleted_at', null)
    .eq('is_active', true)
    .order('name')

  if (error) {
    throw error
  }

  return data ?? []
}

export async function createProduct(
  input: ProductWriteInput
): Promise<{ product: { id: string; name: string; sku: string; variant_id: string } }> {
  return apiFetch('/api/catalog/products', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}
