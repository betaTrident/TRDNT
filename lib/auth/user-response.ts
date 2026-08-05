import type { UserRole } from '@/types/database.types'

export type ManagedUserResponse = {
  id: string
  email: string
  first_name: string
  last_name: string
  role: UserRole
  is_active: boolean
  deleted_at: string | null
  created_at: string
}

type ProfileRow = {
  id: string
  email: string
  first_name: string
  last_name: string
  role: UserRole
  deleted_at: string | null
  created_at: string
}

export function toManagedUser(profile: ProfileRow): ManagedUserResponse {
  return {
    id: profile.id,
    email: profile.email,
    first_name: profile.first_name,
    last_name: profile.last_name,
    role: profile.role,
    is_active: profile.deleted_at === null,
    deleted_at: profile.deleted_at,
    created_at: profile.created_at,
  }
}
