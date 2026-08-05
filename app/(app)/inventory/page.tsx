'use client'

import { redirect } from 'next/navigation'

import { InventoryPageContent } from '@/components/modules/inventory/InventoryPageContent'
import { PageLoadingState } from '@/components/ui/page-state'
import { usePermissions } from '@/lib/auth/useAuth'

export default function InventoryPage() {
  const { canReadInventory, isLoading } = usePermissions()

  if (isLoading) {
    return <PageLoadingState label="Checking permissions…" />
  }

  if (!canReadInventory) {
    redirect('/unauthorized')
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="ia-label">Inventory</p>
        <h1 className="text-2xl font-bold text-ia-on-surface">Stock</h1>
        <p className="text-sm text-ia-secondary">
          View on-hand quantities and adjust stock levels.
        </p>
      </div>
      <InventoryPageContent />
    </div>
  )
}
