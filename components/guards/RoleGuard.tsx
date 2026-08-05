'use client'

import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'

import { PageLoadingState } from '@/components/ui/page-state'
import { useAuth } from '@/lib/auth/useAuth'

type RoleGuardProps = {
  allowedRoles: string[]
  children: ReactNode
}

export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const { hasAnyRole, isLoading } = useAuth()

  if (isLoading) {
    return <PageLoadingState label="Checking access..." />
  }

  if (!hasAnyRole(allowedRoles)) {
    redirect('/unauthorized')
  }

  return <>{children}</>
}
