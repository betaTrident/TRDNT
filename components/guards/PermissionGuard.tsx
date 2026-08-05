'use client'

import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'

import { PageLoadingState } from '@/components/ui/page-state'
import { useAuth } from '@/lib/auth/useAuth'

type PermissionGuardProps = {
  permission: string
  children: ReactNode
}

export function PermissionGuard({ permission, children }: PermissionGuardProps) {
  const { hasPermission, isLoading } = useAuth()

  if (isLoading) {
    return <PageLoadingState label="Checking permissions..." />
  }

  if (!hasPermission(permission)) {
    redirect('/unauthorized')
  }

  return <>{children}</>
}
