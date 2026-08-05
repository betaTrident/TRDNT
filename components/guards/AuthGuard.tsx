'use client'

import { useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'

import { PageLoadingState } from '@/components/ui/page-state'
import { useAuth } from '@/lib/auth/useAuth'

export function AuthGuard({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login')
    }
  }, [isLoading, isAuthenticated, router])

  if (isLoading) {
    return <PageLoadingState label="Authenticating..." />
  }

  if (!isAuthenticated) {
    return null
  }

  return <>{children}</>
}
