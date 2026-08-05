'use client'

import { formatCurrency } from '@/components/modules/catalog/catalog-helpers'
import type { StockListItem } from '@/services/modules/inventory.service'

type StockTableProps = {
  rows: StockListItem[]
  canViewCost: boolean
  canAdjust: boolean
  onAdjust: (row: StockListItem) => void
}

export function StockTable({
  rows,
  canViewCost,
  canAdjust,
  onAdjust,
}: StockTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="border-b border-border text-xs uppercase tracking-wide text-ia-secondary">
            <th className="px-3 py-2 font-medium">Product</th>
            <th className="px-3 py-2 font-medium">Variant</th>
            <th className="px-3 py-2 font-medium">Warehouse</th>
            <th className="px-3 py-2 font-medium text-right">On hand</th>
            <th className="px-3 py-2 font-medium text-right">Reserved</th>
            <th className="px-3 py-2 font-medium text-right">Reorder</th>
            {canViewCost ? (
              <th className="px-3 py-2 font-medium text-right">Avg cost</th>
            ) : null}
            {canAdjust ? (
              <th className="px-3 py-2 font-medium text-right">Actions</th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className="border-b border-border/60 transition-colors hover:bg-ia-surface-high/50"
            >
              <td className="px-3 py-3">
                <p className="font-medium text-ia-on-surface">
                  {row.product_name || '—'}
                </p>
                <p className="font-mono text-xs text-ia-secondary">
                  {row.product_sku}
                </p>
              </td>
              <td className="px-3 py-3 font-mono text-xs text-ia-secondary">
                {row.variant_sku}
              </td>
              <td className="px-3 py-3 text-ia-secondary">
                {row.warehouse_name ?? '—'}
              </td>
              <td className="px-3 py-3 text-right tabular-nums">
                {row.qty_on_hand}
              </td>
              <td className="px-3 py-3 text-right tabular-nums text-ia-secondary">
                {row.qty_reserved}
              </td>
              <td className="px-3 py-3 text-right tabular-nums text-ia-secondary">
                {row.reorder_point}
              </td>
              {canViewCost ? (
                <td className="px-3 py-3 text-right tabular-nums text-ia-secondary">
                  {formatCurrency(row.avg_cost)}
                </td>
              ) : null}
              {canAdjust ? (
                <td className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onAdjust(row)}
                    className="text-sm font-medium text-ia-primary-container hover:underline"
                  >
                    Adjust
                  </button>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
