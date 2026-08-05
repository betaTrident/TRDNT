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
