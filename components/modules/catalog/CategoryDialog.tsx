'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { createCategoryAction } from '@/app/(app)/catalog/actions'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogCancelButton,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  categorySchema,
  type CategoryFormValues,
} from '@/lib/schemas/catalog.schema'

type CategoryDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function CategoryDialog({
  open,
  onOpenChange,
  onSuccess,
}: CategoryDialogProps) {
  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: '',
      description: '',
    },
  })

  function handleClose() {
    form.reset()
    onOpenChange(false)
  }

  async function onSubmit(values: CategoryFormValues) {
    try {
      await createCategoryAction({
        name: values.name,
        description: values.description,
        parent_id: values.parent_id ?? null,
      })
      toast.success('Category created')
      handleClose()
      onSuccess()
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to create category'
      toast.error(message)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : handleClose())}
      title="Add category"
      description="Group products for filtering and reporting."
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="category-name">Name</Label>
          <Input id="category-name" {...form.register('name')} />
          {form.formState.errors.name ? (
            <p className="text-xs text-destructive">
              {form.formState.errors.name.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="category-description">Description (optional)</Label>
          <Input id="category-description" {...form.register('description')} />
        </div>

        <DialogFooter>
          <DialogCancelButton
            onClick={handleClose}
            disabled={form.formState.isSubmitting}
          />
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Saving…' : 'Create category'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}
