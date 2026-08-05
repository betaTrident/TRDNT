import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/types/database.types'

/**
 * Returns true when the caller is rate-limited (blocked).
 * Fails closed on database errors — appropriate for PIN verification.
 */
export async function checkRateLimit(
  client: SupabaseClient<Database>,
  key: string,
  maxAttempts: number,
  windowSeconds: number
): Promise<boolean> {
  try {
    const now = new Date()
    const windowStart = new Date(now.getTime() - windowSeconds * 1000)

    const { data: existing, error: selectError } = await client
      .from('pin_rate_limits')
      .select('attempt_count, window_started_at')
      .eq('key', key)
      .maybeSingle()

    if (selectError) {
      console.error('rate-limit select error:', selectError)
      return true
    }

    if (!existing) {
      const { error: insertError } = await client.from('pin_rate_limits').insert({
        key,
        attempt_count: 1,
        window_started_at: now.toISOString(),
        updated_at: now.toISOString(),
      })

      if (insertError) {
        console.error('rate-limit insert error:', insertError)
        return true
      }

      return false
    }

    const windowStartedAt = new Date(existing.window_started_at)
    const windowExpired = windowStartedAt < windowStart

    if (windowExpired) {
      const { error: resetError } = await client
        .from('pin_rate_limits')
        .update({
          attempt_count: 1,
          window_started_at: now.toISOString(),
          updated_at: now.toISOString(),
        })
        .eq('key', key)

      if (resetError) {
        console.error('rate-limit reset error:', resetError)
        return true
      }

      return false
    }

    const nextCount = existing.attempt_count + 1

    const { error: updateError } = await client
      .from('pin_rate_limits')
      .update({
        attempt_count: nextCount,
        updated_at: now.toISOString(),
      })
      .eq('key', key)

    if (updateError) {
      console.error('rate-limit update error:', updateError)
      return true
    }

    return nextCount > maxAttempts
  } catch (error) {
    console.error('rate-limit unexpected error:', error)
    return true
  }
}
