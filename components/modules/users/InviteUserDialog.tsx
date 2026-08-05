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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  inviteUserSchema,
  type InviteUserFormValues,
} from '@/lib/schemas/users.schema'
import { inviteUser } from '@/services/modules/users.service'

type InviteUserDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  actorRole: 'admin' | 'superadmin'
  onSuccess: () => void
}

export function InviteUserDialog({
  open,
  onOpenChange,
  actorRole,
  onSuccess,
}: InviteUserDialogProps) {
  const form = useForm<InviteUserFormValues>({
    resolver: zodResolver(inviteUserSchema),
    defaultValues: {
      email: '',
      first_name: '',
      last_name: '',
      role: 'staff',
      temporary_password: '',
    },
  })

  function handleClose() {
    form.reset()
    onOpenChange(false)
  }

  async function onSubmit(values: InviteUserFormValues) {
    try {
      await inviteUser({
        email: values.email,
        first_name: values.first_name,
        last_name: values.last_name,
        role: values.role,
        ...(values.temporary_password
          ? { temporary_password: values.temporary_password }
          : {}),
      })

      toast.success('User invited successfully')
      handleClose()
      onSuccess()
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to invite user'
      toast.error(message)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : handleClose())}
      title="Invite user"
      description="Create an account and assign a role. A temporary password is optional if you prefer email onboarding."
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="invite-email">Email</Label>
          <Input
            id="invite-email"
            type="email"
            autoComplete="off"
            {...form.register('email')}
          />
          {form.formState.errors.email ? (
            <p className="text-xs text-destructive">
              {form.formState.errors.email.message}
            </p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="invite-first-name">First name</Label>
            <Input id="invite-first-name" {...form.register('first_name')} />
            {form.formState.errors.first_name ? (
              <p className="text-xs text-destructive">
                {form.formState.errors.first_name.message}
              </p>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="invite-last-name">Last name</Label>
            <Input id="invite-last-name" {...form.register('last_name')} />
            {form.formState.errors.last_name ? (
              <p className="text-xs text-destructive">
                {form.formState.errors.last_name.message}
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="invite-role">Role</Label>
          <select
            id="invite-role"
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

        <div className="space-y-2">
          <Label htmlFor="invite-temp-password">
            Temporary password (optional)
          </Label>
          <Input
            id="invite-temp-password"
            type="password"
            autoComplete="new-password"
            placeholder="Leave blank to send invite email"
            {...form.register('temporary_password')}
          />
          {form.formState.errors.temporary_password ? (
            <p className="text-xs text-destructive">
              {form.formState.errors.temporary_password.message}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <DialogCancelButton
            onClick={handleClose}
            disabled={form.formState.isSubmitting}
          />
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Inviting…' : 'Invite user'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}
