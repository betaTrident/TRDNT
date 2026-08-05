import { NextRequest, NextResponse } from 'next/server'

import {
  actorHasPermission,
  canManageRole,
  reactivateAuthUser,
  requireAdminSession,
} from '@/lib/auth/require-admin'
import { toManagedUser } from '@/lib/auth/user-response'
import { PERMISSIONS } from '@/lib/permissions'
import type { UserRole } from '@/types/database.types'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function POST(_request: NextRequest, context: RouteContext) {
  const session = await requireAdminSession()
  if ('error' in session) {
    return session.error
  }

  const { user, role, adminClient } = session
  const canUpdate =
    actorHasPermission(user, role, PERMISSIONS.users.update) ||
    role === 'admin' ||
    role === 'superadmin'

  if (!canUpdate) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await context.params

  const { data: target, error: loadError } = await adminClient
    .from('profiles')
    .select(
      'id, email, role, deleted_at, first_name, last_name, created_at'
    )
    .eq('id', id)
    .maybeSingle()

  if (loadError) {
    console.error('users reactivate: failed to load profile', loadError)
    return NextResponse.json({ error: 'Unable to load user' }, { status: 500 })
  }

  if (!target) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 })
  }

  if (!target.deleted_at) {
    return NextResponse.json({ error: 'User is already active' }, { status: 400 })
  }

  if (!canManageRole(role, target.role as UserRole)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const reactivateResult = await reactivateAuthUser(adminClient, id)
  if (reactivateResult.error) {
    return NextResponse.json(
      { error: reactivateResult.error },
      { status: 500 }
    )
  }

  const { data: updated, error: reloadError } = await adminClient
    .from('profiles')
    .select(
      'id, email, role, first_name, last_name, deleted_at, created_at'
    )
    .eq('id', id)
    .single()

  if (reloadError || !updated) {
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({
    user: toManagedUser(updated as Parameters<typeof toManagedUser>[0]),
  })
}
