import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

import { updateSession } from '@/lib/supabase/middleware'

const PUBLIC_ROUTES = [
  '/login',
  '/forgot-password',
  '/reset-password',
  '/auth/callback',
  '/offline',
] as const

const SUPERADMIN_ROUTES = ['/system'] as const
const ADMIN_ROUTES = ['/purchasing', '/users'] as const

function matchesRoute(pathname: string, routes: readonly string[]): boolean {
  return routes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  )
}

function isPublicRoute(pathname: string): boolean {
  return matchesRoute(pathname, PUBLIC_ROUTES)
}

function isSuperadminRoute(pathname: string): boolean {
  return matchesRoute(pathname, SUPERADMIN_ROUTES)
}

function isAdminRoute(pathname: string): boolean {
  return matchesRoute(pathname, ADMIN_ROUTES)
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  const { response, user, envConfigured } = await updateSession(request)

  if (!envConfigured) {
    if (isPublicRoute(pathname)) {
      return response
    }

    return NextResponse.redirect(new URL('/login', request.url))
  }

  if (isPublicRoute(pathname)) {
    if (user) {
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }

    return response
  }

  if (!user) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  const role =
    typeof user.app_metadata?.user_role === 'string'
      ? user.app_metadata.user_role
      : 'staff'

  if (isSuperadminRoute(pathname) && role !== 'superadmin') {
    return NextResponse.redirect(new URL('/unauthorized', request.url))
  }

  if (isAdminRoute(pathname) && !['superadmin', 'admin'].includes(role)) {
    return NextResponse.redirect(new URL('/unauthorized', request.url))
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icons|manifest.json|sw.js|workbox-.*|fallback-.*).*)',
  ],
}
