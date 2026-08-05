import Link from 'next/link'

import { Button } from '@/components/ui/button'

export default function UnauthorizedPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ia-surface p-4">
      <div className="max-w-md text-center">
        <p className="ia-label">Access denied</p>
        <h1 className="mt-2 text-2xl font-bold text-ia-on-surface">
          Unauthorized
        </h1>
        <p className="mt-2 text-sm text-ia-secondary">
          You don&apos;t have permission to view this page. Contact your
          administrator if you believe this is an error.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button asChild variant="outline">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild>
            <Link href="/dashboard">Go to dashboard</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
