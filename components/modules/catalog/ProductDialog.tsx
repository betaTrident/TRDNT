'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { updateProduct } from '@/app/(app)/catalog/actions'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogCancelButton,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { productWriteSchema, type ProductWriteInput } from '@/lib/schemas/catalog.schema'
import { createProduct } from '@/services/modules/catalog.service'
import type { ProductListItem } from '@/services/modules/catalog.service'

type CatalogReferenceData = {
  categories: Array<{ id: string; name: string }>
  taxRates: Array<{ id: string; code: string; name: string }>
  uoms: Array<{ id: string; code: string; name: string }>
}

type ProductDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  product?: ProductListItem | null
  referenceData: CatalogReferenceData
  canViewCost: boolean
  onSuccess: () => void
}

type ProductFormValues = ProductWriteInput

function getDefaultValues(
  referenceData: CatalogReferenceData,
  product?: ProductListItem | null
): ProductFormValues {
  const defaultUom =
    referenceData.uoms.find((uom) => uom.code === 'PCS') ?? referenceData.uoms[0]
  const defaultTax =
    referenceData.taxRates.find((tax) => tax.code === 'NO_TAX') ??
    referenceData.taxRates[0]

  if (product) {
    return {
      name: product.name,
      sku: product.sku,
      category_id: product.category_id,
      uom_id: product.uom_id,
      tax_rate_id: product.tax_rate_id,
      selling_price: product.selling_price,
      cost_price: product.cost_price ?? undefined,
      barcode: product.product_barcodes?.[0]?.barcode ?? '',
    }
  }

  return {
    name: '',
    sku: '',
    category_id: referenceData.categories[0]?.id ?? '',
    uom_id: defaultUom?.id ?? '',
    tax_rate_id: defaultTax?.id ?? '',
    selling_price: 0,
    cost_price: 0,
    barcode: '',
  }
}

export function ProductDialog({
  open,
  onOpenChange,
  product,
  referenceData,
  canViewCost,
  onSuccess,
}: ProductDialogProps) {
  const isEdit = Boolean(product)

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productWriteSchema),
    defaultValues: getDefaultValues(referenceData, product),
  })

  useEffect(() => {
    if (open) {
      form.reset(getDefaultValues(referenceData, product))
    }
  }, [open, product, referenceData, form])

  function handleClose() {
    form.reset()
    onOpenChange(false)
  }

  async function onSubmit(values: ProductFormValues) {
    try {
      if (isEdit && product) {
        await updateProduct({
          id: product.id,
          name: values.name,
          sku: values.sku,
          category_id: values.category_id,
          uom_id: values.uom_id,
          tax_rate_id: values.tax_rate_id,
          selling_price: values.selling_price,
          cost_price: canViewCost ? values.cost_price : undefined,
        })
        toast.success('Product updated')
      } else {
        await createProduct({
          ...values,
          cost_price: canViewCost ? values.cost_price : undefined,
        })
        toast.success('Product created')
      }

      handleClose()
      onSuccess()
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to save product'
      toast.error(message)
    }
  }

  const missingReference =
    referenceData.categories.length === 0 ||
    referenceData.uoms.length === 0 ||
    referenceData.taxRates.length === 0

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : handleClose())}
      title={isEdit ? 'Edit product' : 'Add product'}
      description="Create a catalog item with a default variant. Stock is initialized in the main warehouse."
      className="max-w-xl"
    >
      {missingReference ? (
        <p className="text-sm text-ia-secondary">
          Catalog reference data is missing. Apply the Phase 2 seed migration
          (`supabase/migrations/20260805183142_phase2_catalog_inventory.sql`) to
          bootstrap categories, UOMs, and tax rates.
        </p>
      ) : (
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="product-name">Name</Label>
              <Input id="product-name" {...form.register('name')} />
              {form.formState.errors.name ? (
                <p className="text-xs text-destructive">
                  {form.formState.errors.name.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-sku">SKU</Label>
              <Input id="product-sku" {...form.register('sku')} />
              {form.formState.errors.sku ? (
                <p className="text-xs text-destructive">
                  {form.formState.errors.sku.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-category">Category</Label>
              <select
                id="product-category"
                className="border-input h-9 w-full rounded-md border bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
                {...form.register('category_id')}
              >
                {referenceData.categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-uom">Unit of measure</Label>
              <select
                id="product-uom"
                className="border-input h-9 w-full rounded-md border bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
                {...form.register('uom_id')}
              >
                {referenceData.uoms.map((uom) => (
                  <option key={uom.id} value={uom.id}>
                    {uom.code} — {uom.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-tax">Tax rate</Label>
              <select
                id="product-tax"
                className="border-input h-9 w-full rounded-md border bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
                {...form.register('tax_rate_id')}
              >
                {referenceData.taxRates.map((tax) => (
                  <option key={tax.id} value={tax.id}>
                    {tax.code} — {tax.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-selling-price">Selling price</Label>
              <Input
                id="product-selling-price"
                type="number"
                min="0"
                step="0.01"
                {...form.register('selling_price')}
              />
              {form.formState.errors.selling_price ? (
                <p className="text-xs text-destructive">
                  {form.formState.errors.selling_price.message}
                </p>
              ) : null}
            </div>

            {canViewCost ? (
              <div className="space-y-2">
                <Label htmlFor="product-cost">Cost</Label>
                <Input
                  id="product-cost"
                  type="number"
                  min="0"
                  step="0.01"
                  {...form.register('cost_price')}
                />
              </div>
            ) : null}

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="product-barcode">Barcode (optional)</Label>
              <Input id="product-barcode" {...form.register('barcode')} />
            </div>
          </div>

          <DialogFooter>
            <DialogCancelButton
              onClick={handleClose}
              disabled={form.formState.isSubmitting}
            />
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting
                ? 'Saving…'
                : isEdit
                  ? 'Save changes'
                  : 'Create product'}
            </Button>
          </DialogFooter>
        </form>
      )}
    </Dialog>
  )
}
