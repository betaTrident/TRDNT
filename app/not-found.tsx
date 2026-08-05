import Link from 'next/link'

import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ia-surface p-4">
      <div className="max-w-md text-center">
        <p className="ia-label">404</p>
        <h1 className="mt-2 text-2xl font-bold text-ia-on-surface">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-ia-secondary">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <div className="mt-6">
          <Button asChild>
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
