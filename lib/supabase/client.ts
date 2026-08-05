import { createBrowserClient } from '@supabase/ssr'

import type { Database } from '@/types/database.types'

function getSupabaseBrowserEnv(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''

  return { url, anonKey }
}

/**
 * Browser Supabase client — uses the anon key only; RLS is enforced.
 */
export function createClient() {
  const { url, anonKey } = getSupabaseBrowserEnv()

  if (!url || !anonKey) {
    if (typeof window === 'undefined') {
      // Allow Next.js build/SSR to proceed without env during local scaffold.
      return createBrowserClient<Database>('', '')
    }

    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. ' +
        'Add them to .env.local before using the browser Supabase client.'
    )
  }

  return createBrowserClient<Database>(url, anonKey)
}
