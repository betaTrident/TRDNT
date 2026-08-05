'use server'

import { revalidatePath } from 'next/cache'

import {
  canDeleteProducts,
  canViewProductCost,
  canWriteProducts,
} from '@/lib/auth/catalog-access'
import { resolveActorRole } from '@/lib/auth/require-admin'
import { createProductWithVariant } from '@/lib/catalog/create-product'
import { slugify } from '@/lib/catalog/slug'
import {
  categoryWriteSchema,
  productUpdateSchema,
  productWriteSchema,
  type CategoryWriteInput,
  type ProductWriteInput,
} from '@/lib/schemas/catalog.schema'
import {
  createServerSupabaseClient,
  createServiceRoleClient,
} from '@/lib/supabase/server'
import type { Database } from '@/types/database.types'

async function requireWriteAccess() {
  const supabase = await createServerSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    throw new Error('Unauthorized')
  }

  const adminClient = createServiceRoleClient()
  const role = await resolveActorRole(
    user.id,
    user.app_metadata?.user_role,
    adminClient
  )

  if (!role || !canWriteProducts(user, role)) {
    throw new Error('Forbidden')
  }

  return { user, role, supabase, adminClient }
}

async function requireDeleteAccess() {
  const session = await requireWriteAccess()

  if (!canDeleteProducts(session.user, session.role)) {
    throw new Error('Forbidden')
  }

  return session
}

export async function createProduct(formData: unknown) {
  const { user, role, adminClient } = await requireWriteAccess()

  const parsed = productWriteSchema.safeParse(formData)
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Invalid product data')
  }

  const includeCost = canViewProductCost(user, role)
  const product = await createProductWithVariant(adminClient, parsed.data, {
    includeCost,
    performedBy: user.id,
  })

  revalidatePath('/catalog')
  return product
}

export async function createProductAction(input: ProductWriteInput) {
  return createProduct(input)
}

export async function updateProduct(formData: unknown) {
  const { user, role, adminClient } = await requireWriteAccess()

  const parsed = productUpdateSchema.safeParse(formData)
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Invalid product data')
  }

  const { id, ...updates } = parsed.data
  const includeCost = canViewProductCost(user, role)

  const productUpdate: Database['public']['Tables']['products']['Update'] = {}

  if (updates.name !== undefined) productUpdate.name = updates.name
  if (updates.sku !== undefined) productUpdate.sku = updates.sku
  if (updates.category_id !== undefined) {
    productUpdate.category_id = updates.category_id
  }
  if (updates.uom_id !== undefined) productUpdate.uom_id = updates.uom_id
  if (updates.tax_rate_id !== undefined) {
    productUpdate.tax_rate_id = updates.tax_rate_id
  }
  if (updates.brand_id !== undefined) productUpdate.brand_id = updates.brand_id
  if (updates.selling_price !== undefined) {
    productUpdate.selling_price = updates.selling_price
  }
  if (updates.description !== undefined) {
    productUpdate.description = updates.description?.trim() || null
  }
  if (updates.part_number !== undefined) {
    productUpdate.part_number = updates.part_number?.trim() || null
  }
  if (updates.is_active !== undefined) productUpdate.is_active = updates.is_active

  if (includeCost && updates.cost_price !== undefined) {
    productUpdate.cost_price = updates.cost_price
  }

  const { error } = await adminClient
    .from('products')
    .update(productUpdate)
    .eq('id', id)
    .is('deleted_at', null)

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath('/catalog')
  return { id }
}

export async function softDeleteProduct(productId: string) {
  const { adminClient } = await requireDeleteAccess()

  const deletedAt = new Date().toISOString()

  const { error: productError } = await adminClient
    .from('products')
    .update({ deleted_at: deletedAt, is_active: false })
    .eq('id', productId)
    .is('deleted_at', null)

  if (productError) {
    throw new Error(productError.message)
  }

  const { error: variantError } = await adminClient
    .from('product_variants')
    .update({ deleted_at: deletedAt, is_active: false })
    .eq('product_id', productId)
    .is('deleted_at', null)

  if (variantError) {
    throw new Error(variantError.message)
  }

  revalidatePath('/catalog')
  return { id: productId }
}

export async function createCategory(formData: unknown) {
  const { adminClient } = await requireWriteAccess()

  const parsed = categoryWriteSchema.safeParse(formData)
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Invalid category data')
  }

  const data = parsed.data
  const slug = slugify(data.name)

  const { data: category, error } = await adminClient
    .from('categories')
    .insert({
      name: data.name,
      slug,
      description: data.description?.trim() || null,
      parent_id: data.parent_id ?? null,
    })
    .select('*')
    .single()

  if (error || !category) {
    throw new Error(error?.message ?? 'Unable to create category')
  }

  revalidatePath('/catalog')
  return category
}

export async function createCategoryAction(input: CategoryWriteInput) {
  return createCategory(input)
}
