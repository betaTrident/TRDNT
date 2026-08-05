'use client'

import { useQuery } from '@tanstack/react-query'

import {
  PageEmptyState,
  PageErrorState,
  PageLoadingState,
} from '@/components/ui/page-state'
import { queryKeys } from '@/lib/query-keys'
import { getMovements } from '@/services/modules/inventory.service'

export function MovementsTab() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.inventory.movements({ page: 1 }),
    queryFn: () => getMovements({ page: 1, limit: 50 }),
  })

  if (isLoading) {
    return <PageLoadingState label="Loading movements…" />
  }

  if (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to load movements'

    return (
      <PageErrorState
        title="Unable to load movements"
        message={message}
        onRetry={() => void refetch()}
      />
    )
  }

  const movements = data?.data ?? []

  if (movements.length === 0) {
    return (
      <PageEmptyState
        title="No stock movements yet"
        description="Adjustments and sales will appear here as inventory activity is recorded."
      />
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-border text-xs uppercase tracking-wide text-ia-secondary">
            <th className="px-3 py-2 font-medium">When</th>
            <th className="px-3 py-2 font-medium">Type</th>
            <th className="px-3 py-2 font-medium text-right">Change</th>
            <th className="px-3 py-2 font-medium text-right">After</th>
            <th className="px-3 py-2 font-medium">Notes</th>
          </tr>
        </thead>
        <tbody>
          {movements.map((movement) => (
            <tr
              key={movement.id}
              className="border-b border-border/60 transition-colors hover:bg-ia-surface-high/50"
            >
              <td className="px-3 py-3 text-ia-secondary">
                {new Date(movement.created_at).toLocaleString()}
              </td>
              <td className="px-3 py-3">{movement.movement_type}</td>
              <td className="px-3 py-3 text-right tabular-nums">
                {movement.qty_change > 0 ? '+' : ''}
                {movement.qty_change}
              </td>
              <td className="px-3 py-3 text-right tabular-nums">
                {movement.qty_after}
              </td>
              <td className="px-3 py-3 text-ia-secondary">
                {movement.notes ?? '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
