import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

process.env.OVERRIDE_SECRET = 'test-secret-for-unit-tests-only-32chars!!'

import {
  signOverrideToken,
  verifyOverrideToken,
} from '@/lib/override-token'

describe('override-token', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-08-06T00:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('signs and verifies a token for the same cart hash', () => {
    const token = signOverrideToken({
      cart_hash: 'cart-hash-abc123',
      manager_id: 'manager-uuid',
    })

    expect(
      verifyOverrideToken(token, 'cart-hash-abc123')
    ).toBe(true)
  })

  it('rejects a token when cart_hash does not match', () => {
    const token = signOverrideToken({
      cart_hash: 'cart-hash-abc123',
      manager_id: 'manager-uuid',
    })

    expect(
      verifyOverrideToken(token, 'different-cart-hash')
    ).toBe(false)
  })

  it('rejects an expired token', () => {
    const token = signOverrideToken({
      cart_hash: 'cart-hash-abc123',
      manager_id: 'manager-uuid',
    })

    vi.setSystemTime(new Date('2026-08-06T00:06:00.000Z'))

    expect(
      verifyOverrideToken(token, 'cart-hash-abc123')
    ).toBe(false)
  })
})
