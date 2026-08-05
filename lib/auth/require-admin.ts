import { NextResponse } from 'next/server'
import type { User } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

import {
  ADMIN_STATIC_PERMISSIONS,
  permissionsInclude,
} from '@/lib/permissions'
import {
  createServerSupabaseClient,
  createServiceRoleClient,
} from '@/lib/supabase/server'
import type { Database, UserRole } from '@/types/database.types'

const ADMIN_ROLES: UserRole[] = ['admin', 'superadmin']

export type AdminSession = {
  user: User
  role: UserRole
  supabase: SupabaseClient<Database>
  adminClient: SupabaseClient<Database>
}

export type AdminSessionResult =
  | AdminSession
  | { error: NextResponse }

function isUserRole(value: unknown): value is UserRole {
  return value === 'superadmin' || value === 'admin' || value === 'staff'
}

function readAppMetadataPermissions(user: User): string[] {
  const permissions = user.app_metadata?.permissions

  if (!Array.isArray(permissions)) {
    return []
  }

  return permissions.filter(
    (permission): permission is string => typeof permission === 'string'
  )
}

export async function resolveActorRole(
  userId: string,
  appRole: unknown,
  adminClient: SupabaseClient<Database>
): Promise<UserRole | null> {
  if (isUserRole(appRole)) {
    return appRole
  }

  const { data, error } = await adminClient
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .is('deleted_at', null)
    .maybeSingle()

  if (error) {
    console.error('require-admin: failed to resolve profile role', error)
    return null
  }

  if (data?.role && isUserRole(data.role)) {
    return data.role
  }

  return null
}

export function canManageRole(actor: UserRole, target: UserRole): boolean {
  if (actor === 'superadmin') {
    return target === 'admin' || target === 'staff'
  }

  if (actor === 'admin') {
    return target === 'staff'
  }

  return false
}

export function canAssignRole(
  actor: UserRole,
  targetRole: 'admin' | 'staff'
): boolean {
  if (targetRole === 'staff') {
    return actor === 'admin' || actor === 'superadmin'
  }

  return actor === 'superadmin'
}

export function actorHasPermission(
  user: User,
  role: UserRole,
  permission: string
): boolean {
  const jwtPermissions = readAppMetadataPermissions(user)

  if (permissionsInclude(jwtPermissions, permission)) {
    return true
  }

  if (role === 'superadmin') {
    return true
  }

  if (role === 'admin') {
    return permissionsInclude([...ADMIN_STATIC_PERMISSIONS], permission)
  }

  return false
}

export async function requireAdminSession(): Promise<AdminSessionResult> {
  const supabase = await createServerSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return {
      error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    }
  }

  const adminClient = createServiceRoleClient()
  const role = await resolveActorRole(
    user.id,
    user.app_metadata?.user_role,
    adminClient
  )

  if (!role || !ADMIN_ROLES.includes(role)) {
    return {
      error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
    }
  }

  return { user, role, supabase, adminClient }
}

export async function requireUsersPermission(
  permission: string
): Promise<AdminSessionResult> {
  const session = await requireAdminSession()

  if ('error' in session) {
    return session
  }

  if (!actorHasPermission(session.user, session.role, permission)) {
    return {
      error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
    }
  }

  return session
}

export async function fetchRoleId(
  adminClient: SupabaseClient<Database>,
  role: UserRole
): Promise<string | null> {
  const { data, error } = await adminClient
    .from('roles')
    .select('id')
    .eq('name', role)
    .maybeSingle()

  if (error) {
    console.error('require-admin: failed to fetch role id', error)
    return null
  }

  return data?.id ?? null
}

export async function syncUserProfile(
  adminClient: SupabaseClient<Database>,
  userId: string,
  input: {
    role: UserRole
    first_name?: string
    last_name?: string
    email?: string
  }
): Promise<{ error: string | null }> {
  const roleId = await fetchRoleId(adminClient, input.role)

  if (!roleId) {
    return { error: 'Unable to resolve role' }
  }

  const profileUpdate: Database['public']['Tables']['profiles']['Update'] = {
    role: input.role,
    role_id: roleId,
  }

  if (input.first_name !== undefined) {
    profileUpdate.first_name = input.first_name
  }

  if (input.last_name !== undefined) {
    profileUpdate.last_name = input.last_name
  }

  if (input.email !== undefined) {
    profileUpdate.email = input.email
  }

  const { error: profileError } = await adminClient
    .from('profiles')
    .update(profileUpdate)
    .eq('id', userId)

  if (profileError) {
    console.error('require-admin: failed to sync profile', profileError)
    return { error: 'Unable to update profile' }
  }

  const { error: authError } = await adminClient.auth.admin.updateUserById(
    userId,
    {
      app_metadata: { user_role: input.role },
    }
  )

  if (authError) {
    console.error('require-admin: failed to sync app_metadata', authError)
    return { error: 'Unable to update user role metadata' }
  }

  return { error: null }
}

export async function deactivateAuthUser(
  adminClient: SupabaseClient<Database>,
  userId: string
): Promise<{ error: string | null }> {
  const deletedAt = new Date().toISOString()

  const { error: profileError } = await adminClient
    .from('profiles')
    .update({ deleted_at: deletedAt })
    .eq('id', userId)

  if (profileError) {
    console.error('require-admin: failed to soft-delete profile', profileError)
    return { error: 'Unable to deactivate user' }
  }

  const { error: banError } = await adminClient.auth.admin.updateUserById(
    userId,
    { ban_duration: '876600h' }
  )

  if (banError) {
    console.error('require-admin: failed to ban auth user', banError)
    await adminClient
      .from('profiles')
      .update({ deleted_at: null })
      .eq('id', userId)

    return { error: 'Unable to deactivate user' }
  }

  return { error: null }
}

export async function reactivateAuthUser(
  adminClient: SupabaseClient<Database>,
  userId: string
): Promise<{ error: string | null }> {
  const { error: profileError } = await adminClient
    .from('profiles')
    .update({ deleted_at: null })
    .eq('id', userId)

  if (profileError) {
    console.error('require-admin: failed to clear deleted_at', profileError)
    return { error: 'Unable to reactivate user' }
  }

  const { error: unbanError } = await adminClient.auth.admin.updateUserById(
    userId,
    { ban_duration: 'none' }
  )

  if (unbanError) {
    console.error('require-admin: failed to unban auth user', unbanError)
    return { error: 'Unable to reactivate user' }
  }

  return { error: null }
}
