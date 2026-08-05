import { NextResponse } from 'next/server'
import type { User } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

import {
  actorHasPermission,
  resolveActorRole,
} from '@/lib/auth/require-admin'
import { PERMISSIONS } from '@/lib/permissions'
import {
  createServerSupabaseClient,
  createServiceRoleClient,
} from '@/lib/supabase/server'
import type { Database, UserRole } from '@/types/database.types'

export type AuthenticatedSession = {
  user: User
  role: UserRole
  supabase: SupabaseClient<Database>
  adminClient: SupabaseClient<Database>
}

export async function requireAuthenticatedSession(): Promise<
  AuthenticatedSession | { error: NextResponse }
> {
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

  if (!role) {
    return {
      error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
    }
  }

  return { user, role, supabase, adminClient }
}

export function canReadProducts(user: User, role: UserRole): boolean {
  return (
    actorHasPermission(user, role, PERMISSIONS.products.read) ||
    role === 'admin' ||
    role === 'staff' ||
    role === 'superadmin'
  )
}

export function canWriteProducts(user: User, role: UserRole): boolean {
  return (
    actorHasPermission(user, role, PERMISSIONS.products.write) ||
    role === 'admin' ||
    role === 'superadmin'
  )
}

export function canDeleteProducts(user: User, role: UserRole): boolean {
  return (
    actorHasPermission(user, role, PERMISSIONS.products.delete) ||
    role === 'admin' ||
    role === 'superadmin'
  )
}

export function canViewProductCost(user: User, role: UserRole): boolean {
  return (
    actorHasPermission(user, role, PERMISSIONS.products.cost) ||
    role === 'admin' ||
    role === 'superadmin'
  )
}

export function canReadInventory(user: User, role: UserRole): boolean {
  return (
    actorHasPermission(user, role, PERMISSIONS.inventory.read) ||
    role === 'admin' ||
    role === 'staff' ||
    role === 'superadmin'
  )
}

export function canAdjustInventory(user: User, role: UserRole): boolean {
  return (
    actorHasPermission(user, role, PERMISSIONS.inventory.adjust) ||
    role === 'admin' ||
    role === 'superadmin'
  )
}
