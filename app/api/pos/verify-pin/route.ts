import { NextRequest, NextResponse } from 'next/server'

import { signOverrideToken } from '@/lib/override-token'
import { verifyManagerPin } from '@/lib/pin'
import { peekRateLimit, recordFailedAttempt } from '@/lib/rate-limit'
import { verifyPinSchema } from '@/lib/schemas/pos.schema'
import {
  createServerSupabaseClient,
  createServiceRoleClient,
} from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const ip =
    request.headers.get('cf-connecting-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown'

  const adminClient = createServiceRoleClient()
  const rateLimitKey = `pin:${user.id}:${ip}`

  const limited = await peekRateLimit(adminClient, rateLimitKey, 5, 15 * 60)
  if (limited) {
    return NextResponse.json(
      { error: 'Too many attempts. Try again in 15 minutes.' },
      { status: 429 }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
  }

  const parsed = verifyPinSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
  }

  const { pin, cart_hash } = parsed.data

  const { data: profiles, error: profilesError } = await adminClient
    .from('profiles')
    .select('id, manager_pin_hash, role')
    .in('role', ['admin', 'superadmin'])
    .not('manager_pin_hash', 'is', null)
    .is('deleted_at', null)

  if (profilesError) {
    console.error('verify-pin: failed to load profiles', profilesError)
    return NextResponse.json({ error: 'Unable to verify PIN' }, { status: 500 })
  }

  const match = (
    await Promise.all(
      (profiles ?? []).map(async (profile) => {
        if (!profile.manager_pin_hash) {
          return null
        }

        const isMatch = await verifyManagerPin(pin, profile.manager_pin_hash)
        return isMatch ? profile : null
      })
    )
  ).find((profile) => profile !== null)

  if (!match) {
    const nowLimited = await recordFailedAttempt(
      adminClient,
      rateLimitKey,
      5,
      15 * 60
    )

    if (nowLimited) {
      return NextResponse.json(
        { error: 'Too many attempts. Try again in 15 minutes.' },
        { status: 429 }
      )
    }

    return NextResponse.json({ error: 'Invalid PIN' }, { status: 401 })
  }

  const { error: auditError } = await adminClient.from('audit_logs').insert({
    table_name: 'manager_overrides',
    action: 'INSERT',
    changed_by_id: match.id,
    ip_address: ip,
    new_values: {
      context: 'discount',
      cashier_id: user.id,
      cart_hash,
    },
  })

  if (auditError) {
    console.error('verify-pin: audit log insert failed', auditError)
  }

  const token = signOverrideToken({ cart_hash, manager_id: match.id })

  return NextResponse.json({
    override_token: token,
    expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
  })
}
