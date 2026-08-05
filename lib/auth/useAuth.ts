'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect } from 'react'
import type { User } from '@supabase/supabase-js'

import {
  permissionsInclude,
  PERMISSIONS,
  type PermissionKey,
} from '@/lib/permissions'
import { queryKeys } from '@/lib/query-keys'
import { createClient } from '@/lib/supabase/client'
import type { UserRole } from '@/types/database.types'

function isUserRole(value: unknown): value is UserRole {
  return value === 'superadmin' || value === 'admin' || value === 'staff'
}

function readAppMetadataRole(user: User | null | undefined): UserRole | null {
  const role = user?.app_metadata?.user_role
  return isUserRole(role) ? role : null
}

function readAppMetadataPermissions(user: User | null | undefined): string[] {
  const permissions = user?.app_metadata?.permissions

  if (!Array.isArray(permissions)) {
    return []
  }

  return permissions.filter((permission): permission is string => {
    return typeof permission === 'string'
  })
}

export function useAuth() {
  const supabase = createClient()
  const queryClient = useQueryClient()

  const {
    data: user = null,
    isLoading: isSessionLoading,
  } = useQuery({
    queryKey: queryKeys.auth.session(),
    queryFn: async () => {
      const {
        data: { user: sessionUser },
      } = await supabase.auth.getUser()
      return sessionUser
    },
    staleTime: 60 * 1000,
  })

  const appMetadataRole = readAppMetadataRole(user)
  const needsProfileRoleFallback = Boolean(user) && !appMetadataRole

  const { data: profileRole = null, isLoading: isProfileLoading } = useQuery({
    queryKey: queryKeys.auth.profile(),
    queryFn: async () => {
      if (!user) {
        return null
      }

      // Phase 1 soft fallback until custom_access_token_hook is enabled in Supabase.
      // Never read role from user_metadata — it is user-editable and not authoritative.
      const { data, error } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .is('deleted_at', null)
        .maybeSingle()

      if (error) {
        throw error
      }

      const role = data?.role
      return isUserRole(role) ? role : null
    },
    enabled: needsProfileRoleFallback,
    staleTime: 60 * 1000,
  })

  const role = appMetadataRole ?? profileRole
  const permissions = readAppMetadataPermissions(user)

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.auth.session() })
      void queryClient.invalidateQueries({ queryKey: queryKeys.auth.profile() })
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [queryClient, supabase])

  const hasPermission = useCallback(
    (key: string) => permissionsInclude(permissions, key),
    [permissions]
  )

  const hasAnyRole = useCallback(
    (allowed: string[]) => {
      if (!role) {
        return false
      }

      return allowed.includes(role)
    },
    [role]
  )

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    queryClient.removeQueries({ queryKey: ['auth'] })
  }, [queryClient, supabase])

  return {
    user,
    role,
    roles: role ? [role] : [],
    permissions,
    isLoading: isSessionLoading || (needsProfileRoleFallback && isProfileLoading),
    isAuthenticated: Boolean(user),
    hasPermission,
    hasAnyRole,
    signOut,
  }
}

export function usePermissions() {
  const { hasPermission, isLoading, permissions, role } = useAuth()

  return {
    hasPermission,
    isLoading,
    permissions,
    role,
    canReadProducts: hasPermission(PERMISSIONS.products.read),
    canWriteProducts: hasPermission(PERMISSIONS.products.write),
    canViewProductCost: hasPermission(PERMISSIONS.products.cost),
    canAdjustInventory: hasPermission(PERMISSIONS.inventory.adjust),
    canVoidPosSale: hasPermission(PERMISSIONS.pos.void),
    canManageUsers: hasPermission(PERMISSIONS.users.update),
    canUpdateRolePermissions: hasPermission(
      PERMISSIONS.roles.updatePermissions
    ),
  }
}

export type { PermissionKey }
