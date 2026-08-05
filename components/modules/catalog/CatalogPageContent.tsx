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
import {
  PageEmptyState,
  PageErrorState,
  PageLoadingState,
} from '@/components/ui/page-state'
import { usePermissions } from '@/lib/auth/useAuth'
import { queryKeys } from '@/lib/query-keys'
import {
  getCategories,
  getProducts,
  getTaxRates,
  getUoms,
  type ProductListItem,
} from '@/services/modules/catalog.service'

import { CategoriesSection } from './CategoriesSection'
import { ProductDialog } from './ProductDialog'
import { ProductsTable } from './ProductsTable'
import { ProductsToolbar } from './ProductsToolbar'

type CatalogTab = 'products' | 'categories'

export function CatalogPageContent() {
  const queryClient = useQueryClient()
  const { canReadProducts, canWriteProducts, canViewProductCost } =
    usePermissions()

  const [activeTab, setActiveTab] = useState<CatalogTab>('products')
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [productDialogOpen, setProductDialogOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<ProductListItem | null>(
    null
  )

  const productParams = useMemo(
    () => ({
      search: search.trim() || undefined,
      category_id: categoryId || undefined,
      page: 1,
      limit: 50,
    }),
    [search, categoryId]
  )

  const productsQuery = useQuery({
    queryKey: queryKeys.catalog.products(productParams),
    queryFn: () => getProducts(productParams),
    enabled: canReadProducts,
  })

  const categoriesQuery = useQuery({
    queryKey: queryKeys.catalog.categories(),
    queryFn: getCategories,
    enabled: canReadProducts,
  })

  const taxRatesQuery = useQuery({
    queryKey: queryKeys.catalog.taxRates(),
    queryFn: getTaxRates,
    enabled: canReadProducts,
  })

  const uomsQuery = useQuery({
    queryKey: queryKeys.catalog.uoms(),
    queryFn: getUoms,
    enabled: canReadProducts,
  })

  function invalidateCatalog() {
    void queryClient.invalidateQueries({ queryKey: queryKeys.catalog.all() })
    void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all() })
  }

  function openCreateProduct() {
    setEditingProduct(null)
    setProductDialogOpen(true)
  }

  function openEditProduct(product: ProductListItem) {
    setEditingProduct(product)
    setProductDialogOpen(true)
  }

  const referenceLoading =
    categoriesQuery.isLoading || taxRatesQuery.isLoading || uomsQuery.isLoading

  const seedMissing =
    !referenceLoading &&
    ((categoriesQuery.data?.length ?? 0) === 0 ||
      (uomsQuery.data?.length ?? 0) === 0 ||
      (taxRatesQuery.data?.length ?? 0) === 0)

  if (!canReadProducts) {
    return (
      <PageErrorState
        title="Access denied"
        message="Your account does not have products:read permission."
      />
    )
  }

  if (productsQuery.isLoading || referenceLoading) {
    return <PageLoadingState label="Loading catalog…" />
  }

  if (productsQuery.error || categoriesQuery.error) {
    const message =
      productsQuery.error instanceof Error
        ? productsQuery.error.message
        : categoriesQuery.error instanceof Error
          ? categoriesQuery.error.message
          : 'Unable to load catalog'

    return (
      <PageErrorState
        title="Unable to load catalog"
        message={message}
        onRetry={() => {
          void productsQuery.refetch()
          void categoriesQuery.refetch()
        }}
      />
    )
  }

  const products = productsQuery.data?.data ?? []
  const categories = categoriesQuery.data ?? []

  return (
    <>
      <div className="flex gap-1 rounded-md border border-border bg-ia-surface-card p-1">
        <button
          type="button"
          onClick={() => setActiveTab('products')}
          className={`rounded px-3 py-1.5 text-sm font-medium transition-colors ${
            activeTab === 'products'
              ? 'bg-ia-surface-high text-ia-on-surface'
              : 'text-ia-secondary hover:text-ia-on-surface'
          }`}
        >
          Products
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('categories')}
          className={`rounded px-3 py-1.5 text-sm font-medium transition-colors ${
            activeTab === 'categories'
              ? 'bg-ia-surface-high text-ia-on-surface'
              : 'text-ia-secondary hover:text-ia-on-surface'
          }`}
        >
          Categories
        </button>
      </div>

      {seedMissing ? (
        <PageEmptyState
          title="Catalog seed data required"
          description="Apply the Phase 2 migration (20260805183142_phase2_catalog_inventory.sql) to bootstrap categories, units of measure, and tax rates before adding products."
        />
      ) : null}

      {activeTab === 'products' ? (
        <Card>
          <CardHeader className="space-y-4">
            <div className="space-y-1">
              <CardTitle>Products</CardTitle>
              <CardDescription>
                {productsQuery.data?.total ?? 0} active product
                {(productsQuery.data?.total ?? 0) === 1 ? '' : 's'}
              </CardDescription>
            </div>
            <ProductsToolbar
              search={search}
              categoryId={categoryId}
              categories={categories}
              canWrite={canWriteProducts}
              onSearchChange={setSearch}
              onCategoryChange={setCategoryId}
              onAddProduct={openCreateProduct}
            />
          </CardHeader>
          <CardContent>
            {products.length === 0 ? (
              <PageEmptyState
                title="No products yet"
                description="Create your first product to start tracking stock in the main warehouse."
                action={
                  canWriteProducts ? (
                    <button
                      type="button"
                      onClick={openCreateProduct}
                      className="rounded-md bg-ia-primary-container px-3 py-2 text-sm font-medium text-white"
                    >
                      Add product
                    </button>
                  ) : undefined
                }
              />
            ) : (
              <ProductsTable
                products={products}
                canViewCost={canViewProductCost}
                canWrite={canWriteProducts}
                onEdit={openEditProduct}
              />
            )}
          </CardContent>
        </Card>
      ) : (
        <CategoriesSection
          categories={categories}
          canWrite={canWriteProducts}
          onMutate={invalidateCatalog}
        />
      )}

      <ProductDialog
        open={productDialogOpen}
        onOpenChange={setProductDialogOpen}
        product={editingProduct}
        referenceData={{
          categories,
          taxRates: taxRatesQuery.data ?? [],
          uoms: uomsQuery.data ?? [],
        }}
        canViewCost={canViewProductCost}
        onSuccess={invalidateCatalog}
      />
    </>
  )
}
