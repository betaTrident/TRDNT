'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { ReactNode } from 'react'

import { AuthGuard } from '@/components/guards/AuthGuard'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth/useAuth'
import { cn } from '@/lib/utils'

type AppShellProps = {
  children: ReactNode
}

const navLinkClass =
  'rounded-md px-3 py-2 text-sm font-medium text-ia-secondary transition-colors hover:bg-ia-surface-high hover:text-ia-on-surface'

export function AppShell({ children }: AppShellProps) {
  const router = useRouter()
  const { user, role, isLoading, signOut } = useAuth()

  const isAdmin = role === 'admin' || role === 'superadmin'

  async function handleSignOut() {
    await signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <AuthGuard>
      <div className="flex min-h-screen flex-col bg-ia-surface">
        <header className="border-b border-border bg-ia-surface-card">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex items-center gap-6">
              <Link
                href="/dashboard"
                className="flex items-center gap-2 font-bold tracking-tight text-ia-on-surface"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-md ia-gradient text-xs text-white">
                  T
                </span>
                TRDNT
              </Link>
              <nav className="hidden items-center gap-1 sm:flex">
                <Link href="/dashboard" className={navLinkClass}>
                  Dashboard
                </Link>
                {isAdmin && (
                  <>
                    <Link href="/users" className={navLinkClass}>
                      Users
                    </Link>
                    <Link href="/purchasing" className={navLinkClass}>
                      Purchasing
                    </Link>
                  </>
                )}
                <Link href="/settings" className={navLinkClass}>
                  Settings
                </Link>
              </nav>
            </div>
            <div className="flex items-center gap-3">
              {!isLoading && user && (
                <div className="hidden text-right sm:block">
                  <p className="text-sm font-medium text-ia-on-surface">
                    {user.email}
                  </p>
                  <p className="text-xs capitalize text-ia-secondary">
                    {role ?? 'staff'}
                  </p>
                </div>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSignOut}
              >
                Sign out
              </Button>
            </div>
          </div>
          <nav
            className={cn(
              'flex gap-1 overflow-x-auto border-t border-border px-4 py-2 sm:hidden',
              'mx-auto max-w-7xl'
            )}
          >
            <Link href="/dashboard" className={navLinkClass}>
              Dashboard
            </Link>
            {isAdmin && (
              <>
                <Link href="/users" className={navLinkClass}>
                  Users
                </Link>
                <Link href="/purchasing" className={navLinkClass}>
                  Purchasing
                </Link>
              </>
            )}
            <Link href="/settings" className={navLinkClass}>
              Settings
            </Link>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </AuthGuard>
  )
}
