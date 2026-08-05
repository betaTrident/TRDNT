import type { ProductListItem } from '@/services/modules/catalog.service'

export function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined) {
    return '—'
  }

  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
  }).format(value)
}

export function getProductStockQty(product: ProductListItem): number {
  const variants = product.product_variants ?? []
  return variants.reduce((total, variant) => {
    const stockRows = variant.inventory_stock ?? []
    const variantQty = stockRows.reduce(
      (sum, row) => sum + Number(row.qty_on_hand ?? 0),
      0
    )
    return total + variantQty
  }, 0)
}

export function getDefaultVariant(product: ProductListItem) {
  return product.product_variants?.[0] ?? null
}
