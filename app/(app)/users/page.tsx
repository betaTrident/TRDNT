'use client'

import { RoleGuard } from '@/components/guards/RoleGuard'
import { UsersPageContent } from '@/components/modules/users/UsersPageContent'

export default function UsersPage() {
  return (
    <RoleGuard allowedRoles={['admin', 'superadmin']}>
      <div className="space-y-6">
        <div className="space-y-2">
          <p className="ia-label">Administration</p>
          <h1 className="text-2xl font-bold text-ia-on-surface">Users</h1>
          <p className="text-sm text-ia-secondary">
            Invite teammates, manage roles, and control account access.
          </p>
        </div>
        <UsersPageContent />
      </div>
    </RoleGuard>
  )
}
