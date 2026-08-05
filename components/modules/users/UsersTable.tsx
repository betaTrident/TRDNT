'use client'

import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth/useAuth'
import {
  deactivateUser,
  reactivateUser,
  type ManagedUser,
} from '@/services/modules/users.service'

import { ChangeRoleDialog } from './ChangeRoleDialog'
import { ResetPasswordDialog } from './ResetPasswordDialog'
import { formatUserName, RoleBadge, StatusBadge } from './user-badges'

type UsersTableProps = {
  users: ManagedUser[]
  onMutate: () => void
}

export function UsersTable({ users, onMutate }: UsersTableProps) {
  const { user: actor, role: actorRole } = useAuth()
  const [roleTarget, setRoleTarget] = useState<ManagedUser | null>(null)
  const [resetTarget, setResetTarget] = useState<ManagedUser | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)

  async function handleToggleActive(target: ManagedUser) {
    if (!target.is_active) {
      setPendingId(target.id)
      try {
        await reactivateUser(target.id)
        toast.success('User reactivated')
        onMutate()
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Unable to reactivate user'
        toast.error(message)
      } finally {
        setPendingId(null)
      }
      return
    }

    const confirmed = window.confirm(
      `Deactivate ${target.email}? They will lose access until reactivated.`
    )
    if (!confirmed) {
      return
    }

    setPendingId(target.id)
    try {
      await deactivateUser(target.id)
      toast.success('User deactivated')
      onMutate()
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to deactivate user'
      toast.error(message)
    } finally {
      setPendingId(null)
    }
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wide text-ia-secondary">
              <th className="px-2 py-3 font-medium">User</th>
              <th className="px-2 py-3 font-medium">Role</th>
              <th className="px-2 py-3 font-medium">Status</th>
              <th className="px-2 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {users.map((managedUser) => {
              const isSelf = actor?.id === managedUser.id
              const isBusy = pendingId === managedUser.id

              return (
                <tr key={managedUser.id} className="align-middle">
                  <td className="px-2 py-3">
                    <p className="font-medium text-ia-on-surface">
                      {formatUserName(
                        managedUser.first_name,
                        managedUser.last_name,
                        managedUser.email
                      )}
                    </p>
                    <p className="text-ia-secondary">{managedUser.email}</p>
                  </td>
                  <td className="px-2 py-3">
                    <RoleBadge role={managedUser.role} />
                  </td>
                  <td className="px-2 py-3">
                    <StatusBadge isActive={managedUser.is_active} />
                  </td>
                  <td className="px-2 py-3">
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={
                          isSelf ||
                          isBusy ||
                          !managedUser.is_active ||
                          managedUser.role === 'superadmin'
                        }
                        onClick={() => setRoleTarget(managedUser)}
                      >
                        Change role
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isSelf || isBusy || !managedUser.is_active}
                        onClick={() => setResetTarget(managedUser)}
                      >
                        Reset password
                      </Button>
                      <Button
                        type="button"
                        variant={
                          managedUser.is_active ? 'destructive' : 'secondary'
                        }
                        size="sm"
                        disabled={isSelf || isBusy}
                        onClick={() => void handleToggleActive(managedUser)}
                      >
                        {isBusy
                          ? 'Saving…'
                          : managedUser.is_active
                            ? 'Deactivate'
                            : 'Reactivate'}
                      </Button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <ChangeRoleDialog
        user={roleTarget}
        actorRole={actorRole === 'superadmin' ? 'superadmin' : 'admin'}
        onOpenChange={(open) => {
          if (!open) {
            setRoleTarget(null)
          }
        }}
        onSuccess={onMutate}
      />

      <ResetPasswordDialog
        user={resetTarget}
        onOpenChange={(open) => {
          if (!open) {
            setResetTarget(null)
          }
        }}
      />
    </>
  )
}
