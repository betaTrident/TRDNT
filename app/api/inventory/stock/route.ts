import { NextRequest, NextResponse } from 'next/server'

import {
  canReadInventory,
  requireAuthenticatedSession,
} from '@/lib/auth/catalog-access'
import { queryStockList } from '@/lib/catalog/list-sources'

export async function GET(request: NextRequest) {
  const session = await requireAuthenticatedSession()
  if ('error' in session) {
    return session.error
  }

  const { user, role, supabase } = session

  if (!canReadInventory(user, role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const params = request.nextUrl.searchParams
  const search = params.get('search') ?? undefined
  const warehouseId = params.get('warehouse_id') ?? undefined
  const page = Number(params.get('page') ?? '1')
  const limit = Number(params.get('limit') ?? '50')
  const from = (page - 1) * limit
  const to = from + limit - 1

  const { source, result } = await queryStockList(supabase, {
    search,
    warehouse_id: warehouseId,
    from,
    to,
  })

  const { data, error, count } = result

  if (error) {
    console.error('inventory stock GET failed', error)
    return NextResponse.json({ error: 'Unable to load stock' }, { status: 500 })
  }

  const normalized =
    source === 'inventory_stock_list'
      ? data ?? []
      : (data ?? []).map((row) => {
          const record = row as {
            id: string
            product_variant_id: string
            warehouse_id: string
            qty_on_hand: number
            qty_reserved: number
            avg_cost: number | null
            product_variant?: {
              variant_sku: string
              product?: { name: string; sku: string } | null
            } | null
            warehouse?: { name: string } | null
          }

          return {
            id: record.id,
            product_variant_id: record.product_variant_id,
            warehouse_id: record.warehouse_id,
            qty_on_hand: record.qty_on_hand,
            qty_reserved: record.qty_reserved,
            avg_cost: record.avg_cost,
            product_name: record.product_variant?.product?.name ?? null,
            product_sku: record.product_variant?.product?.sku ?? null,
            variant_sku: record.product_variant?.variant_sku ?? null,
            warehouse_name: record.warehouse?.name ?? null,
          }
        })

  return NextResponse.json({
    data: normalized,
    total: count ?? 0,
  })
}
