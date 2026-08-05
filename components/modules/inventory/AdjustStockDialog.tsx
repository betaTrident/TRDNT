'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogCancelButton,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { adjustStock } from '@/services/modules/inventory.service'
import type { StockListItem } from '@/services/modules/inventory.service'

const adjustFormSchema = z.object({
  qty_change: z.coerce
    .number({ invalid_type_error: 'Quantity is required' })
    .refine((value) => value !== 0, { message: 'Quantity cannot be zero' }),
  reason: z.string().min(1, 'Reason is required').max(500),
})

type AdjustFormValues = z.infer<typeof adjustFormSchema>

type AdjustStockDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  stockRow: StockListItem | null
  onSuccess: () => void
}

export function AdjustStockDialog({
  open,
  onOpenChange,
  stockRow,
  onSuccess,
}: AdjustStockDialogProps) {
  const form = useForm<AdjustFormValues>({
    resolver: zodResolver(adjustFormSchema),
    defaultValues: {
      qty_change: 0,
      reason: '',
    },
  })

  useEffect(() => {
    if (open) {
      form.reset({ qty_change: 0, reason: '' })
    }
  }, [open, form])

  function handleClose() {
    form.reset()
    onOpenChange(false)
  }

  async function onSubmit(values: AdjustFormValues) {
    if (!stockRow) {
      return
    }

    try {
      await adjustStock({
        variant_id: stockRow.product_variant_id,
        warehouse_id: stockRow.warehouse_id,
        qty_change: values.qty_change,
        reason: values.reason,
      })
      toast.success('Stock adjusted')
      handleClose()
      onSuccess()
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to adjust stock'
      toast.error(message)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : handleClose())}
      title="Adjust stock"
      description={
        stockRow
          ? `${stockRow.product_name} · ${stockRow.variant_sku} · On hand ${stockRow.qty_on_hand}`
          : undefined
      }
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="adjust-qty">Quantity change</Label>
          <Input
            id="adjust-qty"
            type="number"
            step="1"
            placeholder="Use negative values to reduce stock"
            {...form.register('qty_change')}
          />
          {form.formState.errors.qty_change ? (
            <p className="text-xs text-destructive">
              {form.formState.errors.qty_change.message}
            </p>
          ) : (
            <p className="text-xs text-ia-secondary">
              Positive adds stock; negative removes stock.
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="adjust-reason">Reason</Label>
          <Input
            id="adjust-reason"
            placeholder="e.g. Cycle count correction"
            {...form.register('reason')}
          />
          {form.formState.errors.reason ? (
            <p className="text-xs text-destructive">
              {form.formState.errors.reason.message}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <DialogCancelButton
            onClick={handleClose}
            disabled={form.formState.isSubmitting}
          />
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Saving…' : 'Apply adjustment'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}
