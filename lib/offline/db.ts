import type { DBSchema, IDBPDatabase } from 'idb'
import { openDB } from 'idb'

export const OFFLINE_DB_NAME = 'trdnt-pos-offline'
export const OFFLINE_DB_VERSION = 1

export type OfflineCategory = {
  id: string
  name: string
}

export type OfflineProductVariant = {
  id: string
  variant_sku: string
  selling_price: number
  inventory_stock?: Array<{ qty_on_hand: number }>
  product_barcodes?: Array<{ barcode: string }>
}

export type OfflineProduct = {
  id: string
  name: string
  sku: string
  selling_price: number
  category_id: string
  product_variants?: OfflineProductVariant[]
}

export type PendingSale = {
  offline_id: string
  payload: Record<string, unknown>
  created_at: string
}

export interface TRDNTOfflineDB extends DBSchema {
  products: {
    key: string
    value: OfflineProduct
  }
  categories: {
    key: string
    value: OfflineCategory
  }
  pendingSales: {
    key: string
    value: PendingSale
    indexes: { 'by-created': string }
  }
}

let dbPromise: Promise<IDBPDatabase<TRDNTOfflineDB>> | null = null

export function openTRDNTDB(): Promise<IDBPDatabase<TRDNTOfflineDB>> {
  if (!dbPromise) {
    dbPromise = openDB<TRDNTOfflineDB>(OFFLINE_DB_NAME, OFFLINE_DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('products')) {
          db.createObjectStore('products', { keyPath: 'id' })
        }

        if (!db.objectStoreNames.contains('categories')) {
          db.createObjectStore('categories', { keyPath: 'id' })
        }

        if (!db.objectStoreNames.contains('pendingSales')) {
          const store = db.createObjectStore('pendingSales', { keyPath: 'offline_id' })
          store.createIndex('by-created', 'created_at')
        }
      },
    })
  }

  return dbPromise
}
