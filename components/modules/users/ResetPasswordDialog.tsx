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
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '@/lib/schemas/users.schema'
import {
  resetUserPassword,
  type ManagedUser,
} from '@/services/modules/users.service'

type ResetPasswordDialogProps = {
  user: ManagedUser | null
  onOpenChange: (open: boolean) => void
}

export function ResetPasswordDialog({
  user,
  onOpenChange,
}: ResetPasswordDialogProps) {
  const open = Boolean(user)

  const form = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      mode: 'email',
      password: '',
      confirmPassword: '',
    },
  })

  const mode = form.watch('mode')

  function handleClose() {
    form.reset({ mode: 'email', password: '', confirmPassword: '' })
    onOpenChange(false)
  }

  async function onSubmit(values: ResetPasswordFormValues) {
    if (!user) {
      return
    }

    try {
      if (values.mode === 'email') {
        await resetUserPassword(user.id, { send_reset_email: true })
        toast.success('Password reset email sent')
      } else {
        await resetUserPassword(user.id, { password: values.password! })
        toast.success('Password updated')
      }

      handleClose()
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to reset password'
      toast.error(message)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? undefined : handleClose())}
      title="Reset password"
      description={
        user ? `Choose how to reset access for ${user.email}.` : undefined
      }
    >
      {user ? (
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="reset-mode">Method</Label>
            <select
              id="reset-mode"
              className="border-input h-9 w-full rounded-md border bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
              {...form.register('mode')}
            >
              <option value="email">Send reset email</option>
              <option value="password">Set new password</option>
            </select>
          </div>

          {mode === 'password' ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="reset-password">New password</Label>
                <Input
                  id="reset-password"
                  type="password"
                  autoComplete="new-password"
                  {...form.register('password')}
                />
                {form.formState.errors.password ? (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.password.message}
                  </p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="reset-confirm-password">Confirm password</Label>
                <Input
                  id="reset-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  {...form.register('confirmPassword')}
                />
                {form.formState.errors.confirmPassword ? (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.confirmPassword.message}
                  </p>
                ) : null}
              </div>
            </>
          ) : (
            <p className="text-sm text-ia-secondary">
              Supabase will email a secure link so the user can choose a new
              password.
            </p>
          )}

          <DialogFooter>
            <DialogCancelButton
              onClick={handleClose}
              disabled={form.formState.isSubmitting}
            />
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting
                ? 'Working…'
                : mode === 'email'
                  ? 'Send reset email'
                  : 'Set password'}
            </Button>
          </DialogFooter>
        </form>
      ) : null}
    </Dialog>
  )
}
