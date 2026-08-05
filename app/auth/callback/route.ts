import { NextResponse } from 'next/server'

import { createServerSupabaseClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const nextPath = searchParams.get('next') ?? '/dashboard'
  const safeNext = nextPath.startsWith('/') ? nextPath : '/dashboard'

  if (!code) {
    return NextResponse.redirect(`${origin}/login`)
  }

  try {
    const supabase = await createServerSupabaseClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (error) {
      return NextResponse.redirect(`${origin}/login?error=auth_callback`)
    }

    return NextResponse.redirect(`${origin}${safeNext}`)
  } catch {
    return NextResponse.redirect(`${origin}/login?error=auth_callback`)
  }
}
