'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageLoadingState } from '@/components/ui/page-state'
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '@/lib/schemas/auth.schema'
import { createClient } from '@/lib/supabase/client'

export default function ResetPasswordPage() {
  const router = useRouter()
  const [sessionReady, setSessionReady] = useState(false)
  const [hasSession, setHasSession] = useState(false)

  const form = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })

  const isSubmitting = form.formState.isSubmitting

  useEffect(() => {
    async function loadSession() {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      setHasSession(!!user)
      setSessionReady(true)
    }

    void loadSession()
  }, [])

  async function onSubmit(values: ResetPasswordFormValues) {
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.updateUser({
        password: values.password,
      })

      if (error) {
        toast.error(error.message)
        return
      }

      toast.success('Password updated. You can sign in with your new password.')
      await supabase.auth.signOut()
      router.replace('/login')
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to update password'
      toast.error(message)
    }
  }

  if (!sessionReady) {
    return <PageLoadingState label="Verifying reset link..." />
  }

  if (!hasSession) {
    return (
      <Card className="border-0 bg-transparent py-0 shadow-none">
        <CardHeader className="px-0">
          <CardTitle>Reset link required</CardTitle>
          <CardDescription>
            Open the password reset link from your email to set a new password.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          <Link href="/forgot-password" className="text-sm text-primary hover:underline">
            Request a new reset link
          </Link>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-0 bg-transparent py-0 shadow-none">
      <CardHeader className="px-0">
        <CardTitle>Set new password</CardTitle>
        <CardDescription>
          Choose a strong password for your TRDNT account.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-0">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="password">New password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              disabled={isSubmitting}
              {...form.register('password')}
            />
            {form.formState.errors.password && (
              <p className="text-xs text-destructive">
                {form.formState.errors.password.message}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm-password">Confirm password</Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              disabled={isSubmitting}
              {...form.register('confirmPassword')}
            />
            {form.formState.errors.confirmPassword && (
              <p className="text-xs text-destructive">
                {form.formState.errors.confirmPassword.message}
              </p>
            )}
          </div>
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Updating…' : 'Update password'}
          </Button>
          <p className="text-center text-sm text-ia-secondary">
            <Link href="/login" className="text-primary hover:underline">
              Back to sign in
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  )
}
