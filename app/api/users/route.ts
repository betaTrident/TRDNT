import { NextRequest, NextResponse } from 'next/server'

import {
  actorHasPermission,
  canAssignRole,
  requireAdminSession,
  syncUserProfile,
} from '@/lib/auth/require-admin'
import { toManagedUser } from '@/lib/auth/user-response'
import { PERMISSIONS } from '@/lib/permissions'
import { inviteUserApiSchema } from '@/lib/schemas/users.schema'
import type { UserRole } from '@/types/database.types'

function getRequestOrigin(request: NextRequest): string {
  return request.headers.get('origin') ?? request.nextUrl.origin
}

function includesDeletedUsers(request: NextRequest): boolean {
  const params = request.nextUrl.searchParams

  return (
    params.get('include_deleted') === '1' ||
    params.get('include_deactivated') === 'true'
  )
}

export async function GET(request: NextRequest) {
  const session = await requireAdminSession()
  if ('error' in session) {
    return session.error
  }

  const { user, role, adminClient } = session
  const canRead =
    actorHasPermission(user, role, PERMISSIONS.users.read) ||
    role === 'admin' ||
    role === 'superadmin'

  if (!canRead) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const includeDeleted = includesDeletedUsers(request)

  if (includeDeleted && role !== 'superadmin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  let query = adminClient
    .from('profiles')
    .select(
      'id, email, role, first_name, last_name, deleted_at, created_at'
    )
    .order('email')

  if (!includeDeleted) {
    query = query.is('deleted_at', null)
  }

  const { data, error } = await query

  if (error) {
    console.error('users GET: failed to list profiles', error)
    return NextResponse.json({ error: 'Unable to load users' }, { status: 500 })
  }

  const users = (data ?? []).map((profile) =>
    toManagedUser(profile as Parameters<typeof toManagedUser>[0])
  )

  return NextResponse.json({ users })
}

export async function POST(request: NextRequest) {
  const session = await requireAdminSession()
  if ('error' in session) {
    return session.error
  }

  const { user, role, adminClient } = session
  const canCreate =
    actorHasPermission(user, role, PERMISSIONS.users.create) ||
    role === 'admin' ||
    role === 'superadmin'

  if (!canCreate) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
  }

  const parsed = inviteUserApiSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
  }

  const {
    email,
    role: targetRole,
    first_name,
    last_name,
    password,
    temporary_password,
  } = parsed.data

  if (!canAssignRole(role, targetRole)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const resolvedPassword = password ?? temporary_password
  const firstName = first_name ?? ''
  const lastName = last_name ?? ''
  const redirectTo = `${getRequestOrigin(request)}/auth/callback`

  let userId: string | undefined

  if (resolvedPassword) {
    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      password: resolvedPassword,
      email_confirm: true,
      app_metadata: { user_role: targetRole },
      user_metadata: { first_name: firstName, last_name: lastName },
    })

    if (error || !data.user) {
      console.error('users POST: createUser failed', error)
      return NextResponse.json(
        { error: error?.message ?? 'Unable to create user' },
        { status: 400 }
      )
    }

    userId = data.user.id
  } else {
    const { data, error } = await adminClient.auth.admin.inviteUserByEmail(
      email,
      {
        data: { first_name: firstName, last_name: lastName },
        redirectTo,
      }
    )

    if (error || !data.user) {
      console.error('users POST: inviteUserByEmail failed', error)
      return NextResponse.json(
        { error: error?.message ?? 'Unable to invite user' },
        { status: 400 }
      )
    }

    userId = data.user.id

    const { error: metadataError } =
      await adminClient.auth.admin.updateUserById(userId, {
        app_metadata: { user_role: targetRole },
      })

    if (metadataError) {
      console.error('users POST: failed to set app_metadata', metadataError)
      return NextResponse.json(
        { error: 'User invited but role metadata update failed' },
        { status: 500 }
      )
    }
  }

  const syncResult = await syncUserProfile(adminClient, userId, {
    role: targetRole,
    first_name: firstName,
    last_name: lastName,
    email,
  })

  if (syncResult.error) {
    return NextResponse.json({ error: syncResult.error }, { status: 500 })
  }

  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select(
      'id, email, role, first_name, last_name, deleted_at, created_at'
    )
    .eq('id', userId)
    .single()

  if (profileError || !profile) {
    return NextResponse.json(
      {
        id: userId,
        email,
        role: targetRole as UserRole,
      },
      { status: 201 }
    )
  }

  return NextResponse.json(
    { user: toManagedUser(profile as Parameters<typeof toManagedUser>[0]) },
    { status: 201 }
  )
}
