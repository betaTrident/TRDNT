import type { UserRole } from '@/types/database.types'
import { cn } from '@/lib/utils'

const roleStyles: Record<UserRole, string> = {
  superadmin: 'bg-primary/15 text-primary',
  admin: 'bg-ia-surface-high text-ia-on-surface',
  staff: 'bg-muted text-muted-foreground',
}

type RoleBadgeProps = {
  role: UserRole
  className?: string
}

export function RoleBadge({ role, className }: RoleBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex rounded-md px-2 py-1 text-xs font-medium capitalize',
        roleStyles[role],
        className
      )}
    >
      {role}
    </span>
  )
}

type StatusBadgeProps = {
  isActive: boolean
}

export function StatusBadge({ isActive }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex rounded-md px-2 py-1 text-xs font-medium',
        isActive
          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
          : 'bg-destructive/15 text-destructive'
      )}
    >
      {isActive ? 'Active' : 'Deactivated'}
    </span>
  )
}

export function formatUserName(
  firstName: string,
  lastName: string,
  email: string
): string {
  const fullName = [firstName, lastName].filter(Boolean).join(' ')
  return fullName || email
}
