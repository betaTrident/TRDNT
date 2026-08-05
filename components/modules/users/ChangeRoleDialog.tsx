'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogCancelButton,
  DialogFooter,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  changeRoleSchema,
  type ChangeRoleFormValues,
} from '@/lib/schemas/users.schema'
import { updateUser, type ManagedUser } from '@/services/modules/users.service'

type ChangeRoleDialogProps = {
  user: ManagedUser | null
  actorRole: 'admin' | 'superadmin'
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function ChangeRoleDialog({
  user,
  actorRole,
  onOpenChange,
  onSuccess,
}: ChangeRoleDialogProps) {
  const open = Boolean(user)

  const form = useForm<ChangeRoleFormValues>({
    resolver: zodResolver(changeRoleSchema),
    values: user
      ? {
          role: user.role === 'admin' ? 'admin' : 'staff',
        }
      : { role: 'staff' },
  })

  function handleClose() {
    onOpenChange(false)
  }

  async function onSubmit(values: ChangeRoleFormValues) {
    if (!user) {
      return
    }

    try {
      await updateUser(user.id, { role: values.role })
      toast.success('Role updated')
      handleClose()
      onSuccess()
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to change role'
      toast.error(message)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? undefined : handleClose())}
      title="Change role"
      description={
        user
          ? `Update role for ${user.email}. Changes apply on next sign-in.`
          : undefined
      }
    >
      {user ? (
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="change-role">Role</Label>
            <select
              id="change-role"
              className="border-input h-9 w-full rounded-md border bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
              {...form.register('role')}
            >
              <option value="staff">Staff</option>
              {actorRole === 'superadmin' ? (
                <option value="admin">Admin</option>
              ) : null}
            </select>
            {form.formState.errors.role ? (
              <p className="text-xs text-destructive">
                {form.formState.errors.role.message}
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <DialogCancelButton
              onClick={handleClose}
              disabled={form.formState.isSubmitting}
            />
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? 'Saving…' : 'Save role'}
            </Button>
          </DialogFooter>
        </form>
      ) : null}
    </Dialog>
  )
}
