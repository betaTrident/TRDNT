import { NextRequest, NextResponse } from 'next/server'

import {
  canAdjustInventory,
  requireAuthenticatedSession,
} from '@/lib/auth/catalog-access'
import { stockAdjustSchema } from '@/lib/schemas/inventory.schema'
import { createServiceRoleClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  const session = await requireAuthenticatedSession()
  if ('error' in session) {
    return session.error
  }

  const { user, role } = session

  if (!canAdjustInventory(user, role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
  }

  const parsed = stockAdjustSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 }
    )
  }

  const adminClient = createServiceRoleClient()
  const { error } = await adminClient.rpc('adjust_stock', {
    _variant_id: parsed.data.variant_id,
    _warehouse_id: parsed.data.warehouse_id,
    _qty_change: parsed.data.qty_change,
    _reason: parsed.data.reason,
    _performed_by: user.id,
  })

  if (error) {
    console.error('inventory adjust failed', error)
    return NextResponse.json({ error: error.message }, { status: 422 })
  }

  return NextResponse.json({ success: true })
}
