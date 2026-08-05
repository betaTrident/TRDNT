import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/types/database.types'

type RateLimitClient = SupabaseClient<Database>

type RateLimitRow = {
  attempt_count: number
  window_started_at: string
}

async function loadRateLimitRow(
  client: RateLimitClient,
  key: string
): Promise<RateLimitRow | null> {
  const { data: existing, error: selectError } = await client
    .from('pin_rate_limits')
    .select('attempt_count, window_started_at')
    .eq('key', key)
    .maybeSingle()

  if (selectError) {
    console.error('rate-limit select error:', selectError)
    throw selectError
  }

  return existing
}

function isWindowExpired(windowStartedAt: string, windowSeconds: number) {
  const now = Date.now()
  const windowStart = now - windowSeconds * 1000
  return new Date(windowStartedAt).getTime() < windowStart
}

/**
 * Returns true when the caller is already rate-limited (blocked).
 * Does not increment the attempt counter.
 */
export async function peekRateLimit(
  client: RateLimitClient,
  key: string,
  maxAttempts: number,
  windowSeconds: number
): Promise<boolean> {
  try {
    const existing = await loadRateLimitRow(client, key)

    if (!existing) {
      return false
    }

    if (isWindowExpired(existing.window_started_at, windowSeconds)) {
      return false
    }

    return existing.attempt_count >= maxAttempts
  } catch (error) {
    console.error('rate-limit peek unexpected error:', error)
    return true
  }
}

/**
 * Records a failed attempt and returns true when the caller is now blocked.
 */
export async function recordFailedAttempt(
  client: RateLimitClient,
  key: string,
  maxAttempts: number,
  windowSeconds: number
): Promise<boolean> {
  try {
    const now = new Date()
    const existing = await loadRateLimitRow(client, key)

    if (!existing || isWindowExpired(existing.window_started_at, windowSeconds)) {
      const { error: upsertError } = await client.from('pin_rate_limits').upsert(
        {
          key,
          attempt_count: 1,
          window_started_at: now.toISOString(),
          updated_at: now.toISOString(),
        },
        { onConflict: 'key' }
      )

      if (upsertError) {
        console.error('rate-limit upsert error:', upsertError)
        return true
      }

      return 1 >= maxAttempts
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

    return nextCount >= maxAttempts
  } catch (error) {
    console.error('rate-limit record unexpected error:', error)
    return true
  }
}

/**
 * Returns true when the caller is rate-limited (blocked).
 * Increments the attempt counter — prefer peek + recordFailedAttempt for PIN flows.
 */
export async function checkRateLimit(
  client: RateLimitClient,
  key: string,
  maxAttempts: number,
  windowSeconds: number
): Promise<boolean> {
  const blocked = await peekRateLimit(client, key, maxAttempts, windowSeconds)
  if (blocked) {
    return true
  }

  return recordFailedAttempt(client, key, maxAttempts, windowSeconds)
}
