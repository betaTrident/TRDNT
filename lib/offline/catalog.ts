import { createClient } from '@/lib/supabase/client'
import { OFFLINE_PRODUCT_SELECT } from '@/lib/catalog/list-sources'

import { openTRDNTDB, type OfflineCategory, type OfflineProduct } from './db'

export async function syncCatalogForOffline(): Promise<void> {
  const supabase = createClient()
  const db = await openTRDNTDB()

  const [productsResult, categoriesResult] = await Promise.all([
    supabase
      .from('products')
      .select(OFFLINE_PRODUCT_SELECT)
      .eq('is_active', true)
      .is('deleted_at', null),
    supabase
      .from('categories')
      .select('id, name')
      .eq('is_active', true)
      .is('deleted_at', null),
  ])

  if (productsResult.error) {
    throw productsResult.error
  }

  if (categoriesResult.error) {
    throw categoriesResult.error
  }

  const products = (productsResult.data ?? []).map((product) => ({
    id: product.id,
    name: product.name,
    sku: product.sku,
    selling_price: product.selling_price,
    category_id: product.category_id,
    product_variants: (product.product_variants ?? []).map((variant) => ({
      id: variant.id,
      variant_sku: variant.variant_sku,
      selling_price: variant.selling_price ?? product.selling_price,
      inventory_stock: variant.inventory_stock,
      product_barcodes: variant.product_barcodes,
    })),
  })) satisfies OfflineProduct[]

  const categories = (categoriesResult.data ?? []) as OfflineCategory[]

  const tx = db.transaction(['products', 'categories'], 'readwrite')

  await Promise.all([
    ...products.map((product) => tx.objectStore('products').put(product)),
    ...categories.map((category) => tx.objectStore('categories').put(category)),
  ])

  await tx.done
}
