'use client'

import { redirect } from 'next/navigation'

import { CatalogPageContent } from '@/components/modules/catalog/CatalogPageContent'
import { PageLoadingState } from '@/components/ui/page-state'
import { usePermissions } from '@/lib/auth/useAuth'

export default function CatalogPage() {
  const { canReadProducts, isLoading } = usePermissions()

  if (isLoading) {
    return <PageLoadingState label="Checking permissions…" />
  }

  if (!canReadProducts) {
    redirect('/unauthorized')
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="ia-label">Catalog</p>
        <h1 className="text-2xl font-bold text-ia-on-surface">Products</h1>
        <p className="text-sm text-ia-secondary">
          Manage products, categories, and pricing for your store.
        </p>
      </div>
      <CatalogPageContent />
    </div>
  )
}
