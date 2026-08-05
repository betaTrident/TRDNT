import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

type PageLoadingStateProps = {
  label?: string
  className?: string
}

export function PageLoadingState({
  label = 'Loading data...',
  className,
}: PageLoadingStateProps) {
  return (
    <div
      className={cn(
        'flex min-h-44 items-center justify-center py-14',
        className
      )}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="flex flex-col items-center gap-4">
        <div className="relative h-10 w-10">
          <div className="absolute inset-0 rounded-full border-2 border-ia-outline-variant" />
          <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-ia-primary-container" />
        </div>
        <span className="ia-label">{label}</span>
      </div>
    </div>
  )
}

type PageEmptyStateProps = {
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

export function PageEmptyState({
  title,
  description,
  action,
  className,
}: PageEmptyStateProps) {
  return (
    <div
      className={cn(
        'flex min-h-44 flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border px-6 py-10 text-center',
        className
      )}
    >
      <p className="text-sm font-medium text-ia-on-surface">{title}</p>
      {description ? (
        <p className="max-w-md text-sm text-ia-secondary">{description}</p>
      ) : null}
      {action}
    </div>
  )
}

type PageErrorStateProps = {
  title?: string
  message: string
  onRetry?: () => void
  className?: string
}

export function PageErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  className,
}: PageErrorStateProps) {
  return (
    <div
      className={cn(
        'rounded-lg border border-border bg-ia-surface-card p-6',
        className
      )}
    >
      <h3 className="text-base font-semibold text-ia-on-surface">{title}</h3>
      <p className="mt-2 text-sm text-destructive">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-md border border-border px-3 py-1.5 text-sm font-medium text-ia-on-surface transition-colors hover:bg-ia-surface-high"
        >
          Retry
        </button>
      ) : null}
    </div>
  )
}
