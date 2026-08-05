import Link from 'next/link'
import type { ReactNode } from 'react'

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-ia-surface">
      <header className="border-b border-border bg-ia-surface-card">
        <div className="mx-auto flex h-14 max-w-7xl items-center px-4 sm:px-6">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 font-bold tracking-tight text-ia-on-surface"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md ia-gradient text-xs text-white">
              T
            </span>
            TRDNT
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  )
}
