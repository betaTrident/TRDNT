import { NextRequest, NextResponse } from 'next/server'

import { hashManagerPin } from '@/lib/pin'
import { setManagerPinSchema } from '@/lib/schemas/auth.schema'
import {
  createServerSupabaseClient,
  createServiceRoleClient,
} from '@/lib/supabase/server'
import type { UserRole } from '@/types/database.types'

const ADMIN_ROLES: UserRole[] = ['admin', 'superadmin']

async function resolveUserRole(
  userId: string,
  appRole: unknown
): Promise<UserRole | null> {
  if (
    typeof appRole === 'string' &&
    ADMIN_ROLES.includes(appRole as UserRole)
  ) {
    return appRole as UserRole
  }

  const adminClient = createServiceRoleClient()
  const { data, error } = await adminClient
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .is('deleted_at', null)
    .maybeSingle()

  if (error) {
    console.error('manager-pin: failed to resolve profile role', error)
    return null
  }

  if (data?.role && ADMIN_ROLES.includes(data.role)) {
    return data.role
  }

  return null
}

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const role = await resolveUserRole(user.id, user.app_metadata?.user_role)
  if (!role) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
  }

  const parsed = setManagerPinSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
  }

  const { pin, current_password, currentPassword } = parsed.data
  const currentPasswordValue = current_password ?? currentPassword

  if (role !== 'superadmin') {
    if (!currentPasswordValue) {
      return NextResponse.json(
        { error: 'Current password is required' },
        { status: 400 }
      )
    }

    const { error: reauthError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPasswordValue,
    })

    if (reauthError) {
      return NextResponse.json(
        { error: 'Current password is incorrect' },
        { status: 403 }
      )
    }
  }

  const pinHash = await hashManagerPin(pin)
  const { error: updateError } = await supabase
    .from('profiles')
    .update({ manager_pin_hash: pinHash })
    .eq('id', user.id)

  if (updateError) {
    console.error('manager-pin: failed to update profile', updateError)
    return NextResponse.json(
      { error: 'Unable to save manager PIN' },
      { status: 500 }
    )
  }

  return NextResponse.json({ ok: true })
}
