import { createClient } from '@/lib/supabase/client'
import type { StockAdjustInput } from '@/lib/schemas/inventory.schema'

export type StockListParams = {
  search?: string
  warehouse_id?: string
  page?: number
  limit?: number
}

export type StockListItem = {
  id: string
  product_variant_id: string
  warehouse_id: string
  qty_on_hand: number
  qty_reserved: number
  reorder_point: number
  avg_cost: number | null
  product_name: string
  product_sku: string
  variant_sku: string
  warehouse_name: string | null
}

export type StockListResult = {
  data: StockListItem[]
  total: number
}

export type MovementListParams = {
  variant_id?: string
  warehouse_id?: string
  page?: number
  limit?: number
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

export async function getStock(
  params: StockListParams = {}
): Promise<StockListResult> {
  const searchParams = new URLSearchParams()

  if (params.search?.trim()) {
    searchParams.set('search', params.search.trim())
  }

  if (params.warehouse_id) {
    searchParams.set('warehouse_id', params.warehouse_id)
  }

  if (params.page) {
    searchParams.set('page', String(params.page))
  }

  if (params.limit) {
    searchParams.set('limit', String(params.limit))
  }

  const query = searchParams.toString()
  const path = query ? `/api/inventory/stock?${query}` : '/api/inventory/stock'

  return apiFetch<StockListResult>(path)
}

export async function adjustStock(input: StockAdjustInput): Promise<void> {
  await apiFetch<{ success: true }>('/api/inventory/adjust', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function getMovements(params: MovementListParams = {}) {
  const supabase = createClient()
  const page = params.page ?? 1
  const limit = params.limit ?? 50
  const from = (page - 1) * limit
  const to = from + limit - 1

  let query = supabase
    .from('stock_movements')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to)

  if (params.variant_id) {
    query = query.eq('product_variant_id', params.variant_id)
  }

  if (params.warehouse_id) {
    query = query.eq('warehouse_id', params.warehouse_id)
  }

  const { data, error, count } = await query

  if (error) {
    throw error
  }

  return {
    data: data ?? [],
    total: count ?? 0,
  }
}
