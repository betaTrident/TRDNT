'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { PageLoadingState } from '@/components/ui/page-state'
import { useAuth } from '@/lib/auth/useAuth'
import { queryKeys } from '@/lib/query-keys'
import { fetchUsers } from '@/services/modules/users.service'

import { InviteUserDialog } from './InviteUserDialog'
import { UsersTable } from './UsersTable'

export function UsersPageContent() {
  const queryClient = useQueryClient()
  const { role } = useAuth()
  const [inviteOpen, setInviteOpen] = useState(false)
  const [showDeactivated, setShowDeactivated] = useState(false)

  const isSuperadmin = role === 'superadmin'

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.users.list(showDeactivated),
    queryFn: () => fetchUsers(showDeactivated),
  })

  function invalidateUsers() {
    void queryClient.invalidateQueries({ queryKey: ['users', 'list'] })
    void refetch()
  }

  if (isLoading) {
    return <PageLoadingState label="Loading users..." />
  }

  if (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to load users'

    return (
      <Card>
        <CardHeader>
          <CardTitle>Unable to load users</CardTitle>
          <CardDescription>
            Confirm the users API is deployed and your account has admin access.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-destructive">{message}</p>
          <Button type="button" variant="outline" onClick={() => void refetch()}>
            Retry
          </Button>
        </CardContent>
      </Card>
    )
  }

  const users = data ?? []
  const activeCount = users.filter((user) => user.is_active).length

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <CardTitle>Team members</CardTitle>
            <CardDescription>
              {activeCount} active user{activeCount === 1 ? '' : 's'}
              {showDeactivated && users.length > activeCount
                ? ` · ${users.length - activeCount} deactivated shown`
                : ''}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isSuperadmin ? (
              <label className="flex items-center gap-2 text-sm text-ia-secondary">
                <input
                  type="checkbox"
                  className="size-4 rounded border-border"
                  checked={showDeactivated}
                  onChange={(event) => setShowDeactivated(event.target.checked)}
                />
                Show deactivated
              </label>
            ) : null}
            <Button type="button" onClick={() => setInviteOpen(true)}>
              Invite user
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {users.length === 0 ? (
            <div className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-ia-secondary">
              No users match this view. Invite your first teammate to get started.
            </div>
          ) : (
            <UsersTable users={users} onMutate={invalidateUsers} />
          )}
        </CardContent>
      </Card>

      <InviteUserDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        actorRole={isSuperadmin ? 'superadmin' : 'admin'}
        onSuccess={invalidateUsers}
      />
    </>
  )
}
