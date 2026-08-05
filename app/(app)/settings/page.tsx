'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { RoleGuard } from '@/components/guards/RoleGuard'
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
import { useAuth } from '@/lib/auth/useAuth'
import {
  setManagerPinSchema,
  type SetManagerPinFormValues,
} from '@/lib/schemas/auth.schema'

function ManagerPinSection() {
  const { role } = useAuth()
  const [isSaving, setIsSaving] = useState(false)
  const form = useForm<SetManagerPinFormValues>({
    resolver: zodResolver(setManagerPinSchema),
    defaultValues: {
      pin: '',
      current_password: '',
    },
  })

  async function onSubmit(values: SetManagerPinFormValues) {
    setIsSaving(true)
    try {
      const response = await fetch('/api/auth/manager-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      })

      const payload = (await response.json()) as { error?: string }

      if (!response.ok) {
        toast.error(payload.error ?? 'Unable to save manager PIN')
        return
      }

      toast.success('Manager PIN updated')
      form.reset()
    } catch {
      toast.error('Unable to save manager PIN')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Manager PIN</CardTitle>
        <CardDescription>
          Four-digit PIN used to approve POS discount overrides.
          {role === 'superadmin'
            ? ' Superadmins may update without re-entering their password.'
            : ' Your current account password is required to change the PIN.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="max-w-md space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pin">New PIN</Label>
            <Input
              id="pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              placeholder="••••"
              {...form.register('pin')}
            />
            {form.formState.errors.pin && (
              <p className="text-xs text-destructive">
                {form.formState.errors.pin.message}
              </p>
            )}
          </div>
          {role !== 'superadmin' && (
            <div className="space-y-2">
              <Label htmlFor="current_password">Current password</Label>
              <Input
                id="current_password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                {...form.register('current_password')}
              />
              {form.formState.errors.current_password && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.current_password.message}
                </p>
              )}
            </div>
          )}
          <Button type="submit" disabled={isSaving}>
            {isSaving ? 'Saving…' : 'Save manager PIN'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

export default function SettingsPage() {
  const { user, role, isLoading } = useAuth()

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="ia-label">Account</p>
        <h1 className="text-2xl font-bold text-ia-on-surface">Settings</h1>
        <p className="text-sm text-ia-secondary">
          Profile details and security preferences.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>Your account identity in TRDNT.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div>
            <p className="ia-label">Email</p>
            <p className="mt-1 font-medium text-ia-on-surface">
              {isLoading ? 'Loading…' : (user?.email ?? '—')}
            </p>
          </div>
          <div>
            <p className="ia-label">Role</p>
            <p className="mt-1 font-medium capitalize text-ia-on-surface">
              {isLoading ? 'Loading…' : (role ?? 'staff')}
            </p>
          </div>
        </CardContent>
      </Card>

      <RoleGuard allowedRoles={['admin', 'superadmin']}>
        <ManagerPinSection />
      </RoleGuard>

      <Card>
        <CardHeader>
          <CardTitle>Security</CardTitle>
          <CardDescription>Session and access notes.</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-ia-secondary">
          <p>
            Password changes use the forgot-password flow from the sign-in page.
            Manager PINs are hashed server-side and never stored in plain text.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
