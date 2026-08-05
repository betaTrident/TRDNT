'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  PageEmptyState,
  PageErrorState,
  PageLoadingState,
} from '@/components/ui/page-state'
import { usePermissions } from '@/lib/auth/useAuth'
import { queryKeys } from '@/lib/query-keys'
import { getStock, type StockListItem } from '@/services/modules/inventory.service'

import { AdjustStockDialog } from './AdjustStockDialog'
import { MovementsTab } from './MovementsTab'
import { StockTable } from './StockTable'

type InventoryTab = 'stock' | 'movements'

export function InventoryPageContent() {
  const queryClient = useQueryClient()
  const { canReadInventory, canViewProductCost, canAdjustInventory } =
    usePermissions()

  const [activeTab, setActiveTab] = useState<InventoryTab>('stock')
  const [search, setSearch] = useState('')
  const [adjustOpen, setAdjustOpen] = useState(false)
  const [selectedRow, setSelectedRow] = useState<StockListItem | null>(null)

  const stockParams = useMemo(
    () => ({
      search: search.trim() || undefined,
      page: 1,
      limit: 100,
    }),
    [search]
  )

  const stockQuery = useQuery({
    queryKey: queryKeys.inventory.stock(stockParams),
    queryFn: () => getStock(stockParams),
    enabled: canReadInventory,
  })

  function invalidateInventory() {
    void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all() })
    void queryClient.invalidateQueries({ queryKey: queryKeys.catalog.all() })
  }

  function openAdjust(row: StockListItem) {
    setSelectedRow(row)
    setAdjustOpen(true)
  }

  if (!canReadInventory) {
    return (
      <PageErrorState
        title="Access denied"
        message="Your account does not have inventory:read permission."
      />
    )
  }

  if (stockQuery.isLoading) {
    return <PageLoadingState label="Loading inventory…" />
  }

  if (stockQuery.error) {
    const message =
      stockQuery.error instanceof Error
        ? stockQuery.error.message
        : 'Unable to load inventory'

    return (
      <PageErrorState
        title="Unable to load inventory"
        message={message}
        onRetry={() => void stockQuery.refetch()}
      />
    )
  }

  const rows = stockQuery.data?.data ?? []

  return (
    <>
      <div className="flex gap-1 rounded-md border border-border bg-ia-surface-card p-1">
        <button
          type="button"
          onClick={() => setActiveTab('stock')}
          className={`rounded px-3 py-1.5 text-sm font-medium transition-colors ${
            activeTab === 'stock'
              ? 'bg-ia-surface-high text-ia-on-surface'
              : 'text-ia-secondary hover:text-ia-on-surface'
          }`}
        >
          Stock
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('movements')}
          className={`rounded px-3 py-1.5 text-sm font-medium transition-colors ${
            activeTab === 'movements'
              ? 'bg-ia-surface-high text-ia-on-surface'
              : 'text-ia-secondary hover:text-ia-on-surface'
          }`}
        >
          Movements
        </button>
      </div>

      {activeTab === 'stock' ? (
        <Card>
          <CardHeader className="space-y-4">
            <div className="space-y-1">
              <CardTitle>Stock levels</CardTitle>
              <CardDescription>
                {stockQuery.data?.total ?? 0} stock row
                {(stockQuery.data?.total ?? 0) === 1 ? '' : 's'} in the main
                warehouse
              </CardDescription>
            </div>
            <div className="max-w-sm space-y-2">
              <Label htmlFor="stock-search">Search</Label>
              <Input
                id="stock-search"
                placeholder="Search product or SKU…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent>
            {rows.length === 0 ? (
              <PageEmptyState
                title="No stock rows yet"
                description="Create a product in Catalog first. A stock row is auto-created in the main warehouse when the default variant is added."
              />
            ) : (
              <StockTable
                rows={rows}
                canViewCost={canViewProductCost}
                canAdjust={canAdjustInventory}
                onAdjust={openAdjust}
              />
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Recent movements</CardTitle>
            <CardDescription>
              Latest inventory adjustments and ledger entries.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MovementsTab />
          </CardContent>
        </Card>
      )}

      <AdjustStockDialog
        open={adjustOpen}
        onOpenChange={setAdjustOpen}
        stockRow={selectedRow}
        onSuccess={invalidateInventory}
      />
    </>
  )
}
