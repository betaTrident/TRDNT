'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type ProductsToolbarProps = {
  search: string
  categoryId: string
  categories: Array<{ id: string; name: string }>
  canWrite: boolean
  onSearchChange: (value: string) => void
  onCategoryChange: (value: string) => void
  onAddProduct: () => void
}

export function ProductsToolbar({
  search,
  categoryId,
  categories,
  canWrite,
  onSearchChange,
  onCategoryChange,
  onAddProduct,
}: ProductsToolbarProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end">
        <div className="space-y-2 sm:min-w-[220px] sm:flex-1">
          <Label htmlFor="product-search">Search</Label>
          <Input
            id="product-search"
            placeholder="Search by name…"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
          />
        </div>
        <div className="space-y-2 sm:min-w-[180px]">
          <Label htmlFor="product-category-filter">Category</Label>
          <select
            id="product-category-filter"
            className="border-input h-9 w-full rounded-md border bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
            value={categoryId}
            onChange={(event) => onCategoryChange(event.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {canWrite ? (
        <Button type="button" onClick={onAddProduct}>
          Add product
        </Button>
      ) : null}
    </div>
  )
}
