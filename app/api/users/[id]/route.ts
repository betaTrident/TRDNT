import { NextRequest, NextResponse } from 'next/server'

import {
  actorHasPermission,
  canAssignRole,
  canManageRole,
  deactivateAuthUser,
  reactivateAuthUser,
  requireAdminSession,
  syncUserProfile,
} from '@/lib/auth/require-admin'
import { toManagedUser } from '@/lib/auth/user-response'
import { PERMISSIONS } from '@/lib/permissions'
import { updateUserSchema } from '@/lib/schemas/users.schema'
import type { UserRole } from '@/types/database.types'

type RouteContext = {
  params: Promise<{ id: string }>
}

type TargetProfile = {
  id: string
  email: string
  role: UserRole
  first_name: string
  last_name: string
  deleted_at: string | null
  created_at: string
}

async function loadTargetProfile(
  adminClient: ReturnType<
    typeof import('@/lib/supabase/server').createServiceRoleClient
  >,
  id: string
): Promise<TargetProfile | null> {
  const { data, error } = await adminClient
    .from('profiles')
    .select(
      'id, email, role, first_name, last_name, deleted_at, created_at'
    )
    .eq('id', id)
    .maybeSingle()

  if (error) {
    console.error('users [id]: failed to load profile', error)
    return null
  }

  return data as TargetProfile | null
}

export async function PATCH(request: NextRequest, context: RouteContext) {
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

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
  }

  const parsed = updateUserSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
  }

  const target = await loadTargetProfile(adminClient, id)
  if (!target) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 })
  }

  const isSelf = user.id === id
  const { role: nextRole, first_name, last_name, is_active } = parsed.data

  if (is_active === false) {
    if (isSelf) {
      return NextResponse.json(
        { error: 'Cannot deactivate your own account' },
        { status: 400 }
      )
    }

    if (target.role === 'superadmin') {
      return NextResponse.json(
        { error: 'Cannot deactivate a superadmin' },
        { status: 403 }
      )
    }

    if (!canManageRole(role, target.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    if (target.deleted_at) {
      return NextResponse.json(
        { error: 'User is already deactivated' },
        { status: 400 }
      )
    }

    const deactivateResult = await deactivateAuthUser(adminClient, id)
    if (deactivateResult.error) {
      return NextResponse.json(
        { error: deactivateResult.error },
        { status: 500 }
      )
    }
  }

  if (is_active === true) {
    if (!target.deleted_at) {
      return NextResponse.json({ error: 'User is already active' }, { status: 400 })
    }

    if (!canManageRole(role, target.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const reactivateResult = await reactivateAuthUser(adminClient, id)
    if (reactivateResult.error) {
      return NextResponse.json(
        { error: reactivateResult.error },
        { status: 500 }
      )
    }
  }

  if (
    nextRole !== undefined ||
    (first_name !== undefined && is_active === undefined) ||
    (last_name !== undefined && is_active === undefined)
  ) {
    if (target.deleted_at && is_active !== true) {
      return NextResponse.json(
        { error: 'Cannot update a deactivated user' },
        { status: 400 }
      )
    }

    if (!isSelf && nextRole !== undefined && !canManageRole(role, target.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    if (nextRole !== undefined) {
      if (isSelf) {
        return NextResponse.json(
          { error: 'Cannot change your own role' },
          { status: 400 }
        )
      }

      if (!canAssignRole(role, nextRole)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
    }

    const effectiveRole = nextRole ?? target.role

    if (nextRole !== undefined) {
      const syncResult = await syncUserProfile(adminClient, id, {
        role: effectiveRole,
        first_name: first_name ?? target.first_name,
        last_name: last_name ?? target.last_name,
        email: target.email,
      })

      if (syncResult.error) {
        return NextResponse.json({ error: syncResult.error }, { status: 500 })
      }
    } else if (first_name !== undefined || last_name !== undefined) {
      const profileUpdate: {
        first_name?: string
        last_name?: string
      } = {}

      if (first_name !== undefined) {
        profileUpdate.first_name = first_name
      }

      if (last_name !== undefined) {
        profileUpdate.last_name = last_name
      }

      const { error: profileError } = await adminClient
        .from('profiles')
        .update(profileUpdate)
        .eq('id', id)

      if (profileError) {
        console.error('users PATCH: failed to update profile', profileError)
        return NextResponse.json(
          { error: 'Unable to update user' },
          { status: 500 }
        )
      }

      const { error: metadataError } =
        await adminClient.auth.admin.updateUserById(id, {
          user_metadata: {
            first_name: first_name ?? target.first_name,
            last_name: last_name ?? target.last_name,
          },
        })

      if (metadataError) {
        console.error(
          'users PATCH: failed to update user metadata',
          metadataError
        )
      }
    }
  }

  const updated = await loadTargetProfile(adminClient, id)
  if (!updated) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 })
  }

  return NextResponse.json({ user: toManagedUser(updated) })
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const session = await requireAdminSession()
  if ('error' in session) {
    return session.error
  }

  const { user, role, adminClient } = session
  const canDeactivate =
    actorHasPermission(user, role, PERMISSIONS.users.deactivate) ||
    role === 'admin' ||
    role === 'superadmin'

  if (!canDeactivate) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await context.params

  if (user.id === id) {
    return NextResponse.json(
      { error: 'Cannot deactivate your own account' },
      { status: 400 }
    )
  }

  const target = await loadTargetProfile(adminClient, id)
  if (!target) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 })
  }

  if (target.deleted_at) {
    return NextResponse.json(
      { error: 'User is already deactivated' },
      { status: 400 }
    )
  }

  if (target.role === 'superadmin') {
    return NextResponse.json(
      { error: 'Cannot deactivate a superadmin' },
      { status: 403 }
    )
  }

  if (!canManageRole(role, target.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const deactivateResult = await deactivateAuthUser(adminClient, id)
  if (deactivateResult.error) {
    return NextResponse.json(
      { error: deactivateResult.error },
      { status: 500 }
    )
  }

  const updated = await loadTargetProfile(adminClient, id)
  if (!updated) {
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ user: toManagedUser(updated) })
}
