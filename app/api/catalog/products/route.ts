import { NextRequest, NextResponse } from 'next/server'

import {
  canReadProducts,
  canViewProductCost,
  canWriteProducts,
  requireAuthenticatedSession,
} from '@/lib/auth/catalog-access'
import { createProductWithVariant } from '@/lib/catalog/create-product'
import { queryProductList } from '@/lib/catalog/list-sources'
import { productWriteSchema } from '@/lib/schemas/catalog.schema'

export async function GET(request: NextRequest) {
  const session = await requireAuthenticatedSession()
  if ('error' in session) {
    return session.error
  }

  const { user, role, supabase } = session

  if (!canReadProducts(user, role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const params = request.nextUrl.searchParams
  const search = params.get('search') ?? undefined
  const categoryId = params.get('category_id') ?? undefined
  const page = Number(params.get('page') ?? '1')
  const limit = Number(params.get('limit') ?? '20')
  const from = (page - 1) * limit
  const to = from + limit - 1

  const { data, error, count } = await queryProductList(supabase, {
    search,
    category_id: categoryId,
    from,
    to,
  })

  if (error) {
    console.error('catalog products GET failed', error)
    return NextResponse.json({ error: 'Unable to load products' }, { status: 500 })
  }

  return NextResponse.json({
    data: data ?? [],
    total: count ?? 0,
  })
}

export async function POST(request: NextRequest) {
  const session = await requireAuthenticatedSession()
  if ('error' in session) {
    return session.error
  }

  const { user, role, adminClient } = session

  if (!canWriteProducts(user, role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
  }

  const parsed = productWriteSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
  }

  try {
    const product = await createProductWithVariant(adminClient, parsed.data, {
      includeCost: canViewProductCost(user, role),
      performedBy: user.id,
    })

    return NextResponse.json({ product }, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to create product'
    console.error('catalog products POST failed', error)
    return NextResponse.json({ error: message }, { status: 422 })
  }
}
