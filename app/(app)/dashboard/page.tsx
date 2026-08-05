'use client'

import { useAuth, usePermissions } from '@/lib/auth/useAuth'
import { PERMISSIONS } from '@/lib/permissions'

export default function DashboardPage() {
  const { user, role, permissions, isLoading } = useAuth()
  const { canViewProductCost } = usePermissions()

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="ia-label">Phase 1</p>
        <h1 className="text-2xl font-bold text-ia-on-surface">Dashboard</h1>
        <p className="text-sm text-ia-secondary">
          Signed-in overview for your TRDNT workspace.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-ia-surface-card p-4">
          <p className="ia-label">Signed in as</p>
          <p className="mt-2 text-sm font-medium text-ia-on-surface">
            {isLoading ? 'Loading…' : (user?.email ?? '—')}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-ia-surface-card p-4">
          <p className="ia-label">Role</p>
          <p className="mt-2 text-sm font-medium capitalize text-ia-on-surface">
            {isLoading ? 'Loading…' : (role ?? 'staff')}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-ia-surface-card p-4">
          <p className="ia-label">Permissions</p>
          <p className="mt-2 text-sm font-medium text-ia-on-surface">
            {isLoading ? 'Loading…' : permissions.length}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-ia-surface-card p-4">
          <p className="ia-label">{PERMISSIONS.products.cost}</p>
          <p className="mt-2 text-sm font-medium text-ia-on-surface">
            {isLoading ? 'Loading…' : canViewProductCost ? 'Granted' : 'Denied'}
          </p>
        </div>
      </div>
    </div>
  )
}
