'use client'

import type { ProductListItem } from '@/services/modules/catalog.service'

import {
  formatCurrency,
  getProductStockQty,
} from './catalog-helpers'

type ProductsTableProps = {
  products: ProductListItem[]
  canViewCost: boolean
  canWrite: boolean
  onEdit: (product: ProductListItem) => void
}

export function ProductsTable({
  products,
  canViewCost,
  canWrite,
  onEdit,
}: ProductsTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-border text-xs uppercase tracking-wide text-ia-secondary">
            <th className="px-3 py-2 font-medium">SKU</th>
            <th className="px-3 py-2 font-medium">Name</th>
            <th className="px-3 py-2 font-medium">Category</th>
            <th className="px-3 py-2 font-medium text-right">Price</th>
            <th className="px-3 py-2 font-medium text-right">Stock</th>
            {canViewCost ? (
              <th className="px-3 py-2 font-medium text-right">Cost</th>
            ) : null}
            {canWrite ? (
              <th className="px-3 py-2 font-medium text-right">Actions</th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr
              key={product.id}
              className="border-b border-border/60 transition-colors hover:bg-ia-surface-high/50"
            >
              <td className="px-3 py-3 font-mono text-xs text-ia-secondary">
                {product.sku}
              </td>
              <td className="px-3 py-3 font-medium text-ia-on-surface">
                {product.name}
              </td>
              <td className="px-3 py-3 text-ia-secondary">
                {product.category?.name ?? '—'}
              </td>
              <td className="px-3 py-3 text-right tabular-nums">
                {formatCurrency(product.selling_price)}
              </td>
              <td className="px-3 py-3 text-right tabular-nums">
                {getProductStockQty(product)}
              </td>
              {canViewCost ? (
                <td className="px-3 py-3 text-right tabular-nums text-ia-secondary">
                  {formatCurrency(product.cost_price)}
                </td>
              ) : null}
              {canWrite ? (
                <td className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onEdit(product)}
                    className="text-sm font-medium text-ia-primary-container hover:underline"
                  >
                    Edit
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
