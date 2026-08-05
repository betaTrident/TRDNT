import type { ReactNode } from 'react'

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ia-surface p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md ia-gradient">
            <span className="text-lg font-bold text-white">T</span>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-ia-on-surface">
            TRDNT
          </h1>
          <p className="mt-1 text-sm text-ia-secondary">
            Precision retail operations
          </p>
        </div>
        <div className="rounded-lg border border-border bg-ia-surface-card p-6 shadow-sm">
          {children}
        </div>
      </div>
    </div>
  )
}
