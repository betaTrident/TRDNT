import { NextRequest, NextResponse } from 'next/server'

import {
  actorHasPermission,
  canManageRole,
  requireAdminSession,
} from '@/lib/auth/require-admin'
import { PERMISSIONS } from '@/lib/permissions'
import { resetPasswordAdminSchema } from '@/lib/schemas/users.schema'
import type { UserRole } from '@/types/database.types'

type RouteContext = {
  params: Promise<{ id: string }>
}

function getRequestOrigin(request: NextRequest): string {
  return request.headers.get('origin') ?? request.nextUrl.origin
}

export async function POST(request: NextRequest, context: RouteContext) {
  const session = await requireAdminSession()
  if ('error' in session) {
    return session.error
  }

  const { user, role, adminClient } = session
  const canReset =
    actorHasPermission(user, role, PERMISSIONS.users.resetPassword) ||
    role === 'admin' ||
    role === 'superadmin'

  if (!canReset) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await context.params

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
  }

  const parsed = resetPasswordAdminSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
  }

  const { data: target, error: loadError } = await adminClient
    .from('profiles')
    .select('id, email, role, deleted_at')
    .eq('id', id)
    .maybeSingle()

  if (loadError) {
    console.error('users reset-password: failed to load profile', loadError)
    return NextResponse.json({ error: 'Unable to load user' }, { status: 500 })
  }

  if (!target || target.deleted_at) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 })
  }

  if (!canManageRole(role, target.role as UserRole)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  if (parsed.data.password) {
    const { error } = await adminClient.auth.admin.updateUserById(id, {
      password: parsed.data.password,
    })

    if (error) {
      console.error('users reset-password: updateUserById failed', error)
      return NextResponse.json(
        { error: error.message ?? 'Unable to reset password' },
        { status: 400 }
      )
    }

    return NextResponse.json({ ok: true, method: 'password' })
  }

  const redirectTo = `${getRequestOrigin(request)}/reset-password`
  const { error: recoveryError } =
    await adminClient.auth.resetPasswordForEmail(target.email, {
      redirectTo,
    })

  if (recoveryError) {
    console.error(
      'users reset-password: resetPasswordForEmail failed',
      recoveryError
    )
    return NextResponse.json(
      { error: recoveryError.message ?? 'Unable to send reset email' },
      { status: 400 }
    )
  }

  return NextResponse.json({ ok: true, method: 'email' })
}
