'use client'

import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'

import { RoleGuard } from '@/components/guards/RoleGuard'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { PageLoadingState } from '@/components/ui/page-state'
import { createClient } from '@/lib/supabase/client'

type ProfileRow = {
  id: string
  email: string
  first_name: string
  last_name: string
  role: string
}

function UsersContent() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['profiles', 'list'],
    queryFn: async () => {
      const supabase = createClient()
      const { data: profiles, error: queryError } = await supabase
        .from('profiles')
        .select('id, email, first_name, last_name, role')
        .is('deleted_at', null)
        .order('email')

      if (queryError) {
        throw queryError
      }

      return profiles as ProfileRow[]
    },
  })

  if (isLoading) {
    return <PageLoadingState label="Loading users..." />
  }

  if (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to load users'
    toast.error(message)

    return (
      <Card>
        <CardHeader>
          <CardTitle>Unable to load users</CardTitle>
          <CardDescription>
            Row-level security or network issues may block this list until
            policies are applied.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-destructive">{message}</CardContent>
      </Card>
    )
  }

  if (!data?.length) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No users yet</CardTitle>
          <CardDescription>
            Invite and provisioning flows arrive in the next slice.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-ia-secondary">
          When teammates are added, their profiles will appear here.
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Team members</CardTitle>
        <CardDescription>
          {data.length} active profile{data.length === 1 ? '' : 's'}. Invite
          comes next.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border">
          {data.map((profile) => (
            <li
              key={profile.id}
              className="flex items-center justify-between gap-4 py-3 text-sm"
            >
              <div>
                <p className="font-medium text-ia-on-surface">
                  {[profile.first_name, profile.last_name]
                    .filter(Boolean)
                    .join(' ') || profile.email}
                </p>
                <p className="text-ia-secondary">{profile.email}</p>
              </div>
              <span className="rounded-md bg-ia-surface-high px-2 py-1 text-xs font-medium capitalize text-ia-on-surface">
                {profile.role}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

export default function UsersPage() {
  return (
    <RoleGuard allowedRoles={['admin', 'superadmin']}>
      <div className="space-y-6">
        <div className="space-y-2">
          <p className="ia-label">Administration</p>
          <h1 className="text-2xl font-bold text-ia-on-surface">Users</h1>
          <p className="text-sm text-ia-secondary">
            Minimal profile list for Phase 1. Full invite tooling is next.
          </p>
        </div>
        <UsersContent />
      </div>
    </RoleGuard>
  )
}
