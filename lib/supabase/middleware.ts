import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { User } from '@supabase/supabase-js'

import type { Database } from '@/types/database.types'

export type SessionUpdateResult = {
  response: NextResponse
  user: User | null
  envConfigured: boolean
}

/**
 * Refreshes the Supabase auth session and syncs cookies on the response.
 * Returns envConfigured=false when URL/anon key are missing so middleware can
 * degrade gracefully during local scaffold without calling Supabase.
 */
export async function updateSession(
  request: NextRequest
): Promise<SessionUpdateResult> {
  let response = NextResponse.next({ request })

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !anonKey) {
    return { response, user: null, envConfigured: false }
  }

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value)
        })

        response = NextResponse.next({ request })

        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options)
        })
      },
    },
  })

  const {
    data: { user },
  } = await supabase.auth.getUser()

  return { response, user, envConfigured: true }
}
