import type { ManagedUserResponse } from '@/lib/auth/user-response'

export type ManagedUser = ManagedUserResponse

export type InviteUserInput = {
  email: string
  first_name: string
  last_name: string
  role: 'admin' | 'staff'
  temporary_password?: string
}

export type UpdateUserInput = {
  role?: 'admin' | 'staff'
  first_name?: string
  last_name?: string
}

export type ResetPasswordInput =
  | { password: string }
  | { send_reset_email: true }

type ApiError = { error?: string }

async function parseJson<T>(response: Response): Promise<T & ApiError> {
  return (await response.json()) as T & ApiError
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  })

  const payload = await parseJson<T>(response)

  if (!response.ok) {
    throw new Error(payload.error ?? 'Request failed')
  }

  return payload
}

export async function fetchUsers(
  includeDeactivated = false
): Promise<ManagedUser[]> {
  const params = new URLSearchParams()
  if (includeDeactivated) {
    params.set('include_deactivated', 'true')
  }

  const query = params.toString()
  const path = query ? `/api/users?${query}` : '/api/users'
  const payload = await apiFetch<{ users: ManagedUser[] }>(path)
  return payload.users
}

export async function inviteUser(input: InviteUserInput): Promise<ManagedUser> {
  const body = {
    email: input.email,
    first_name: input.first_name,
    last_name: input.last_name,
    role: input.role,
    ...(input.temporary_password
      ? { temporary_password: input.temporary_password }
      : {}),
  }

  const payload = await apiFetch<{ user?: ManagedUser } & Partial<ManagedUser>>(
    '/api/users',
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  )

  if (payload.user) {
    return payload.user
  }

  return {
    id: payload.id!,
    email: payload.email!,
    first_name: input.first_name,
    last_name: input.last_name,
    role: payload.role!,
    is_active: true,
    deleted_at: null,
    created_at: new Date().toISOString(),
  }
}

export async function updateUser(
  id: string,
  input: UpdateUserInput
): Promise<void> {
  await apiFetch(`/api/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export async function deactivateUser(id: string): Promise<void> {
  await apiFetch(`/api/users/${id}`, {
    method: 'DELETE',
  })
}

export async function reactivateUser(id: string): Promise<void> {
  await apiFetch(`/api/users/${id}/reactivate`, {
    method: 'POST',
  })
}

export async function resetUserPassword(
  id: string,
  input: ResetPasswordInput
): Promise<void> {
  await apiFetch<{ ok: true }>(`/api/users/${id}/reset-password`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}
