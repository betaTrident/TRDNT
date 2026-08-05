import { describe, expect, it } from 'vitest'

import {
  assertValidManagerPin,
  hashManagerPin,
  verifyManagerPin,
} from '@/lib/pin'

describe('pin', () => {
  it('hashes and verifies a valid manager PIN', async () => {
    const hash = await hashManagerPin('1234')

    expect(await verifyManagerPin('1234', hash)).toBe(true)
    expect(await verifyManagerPin('9999', hash)).toBe(false)
  })

  it('rejects invalid PIN formats before hashing', async () => {
    await expect(hashManagerPin('12')).rejects.toThrow('PIN must be 4–6 digits')
    await expect(hashManagerPin('1234567')).rejects.toThrow(
      'PIN must be 4–6 digits'
    )
    await expect(hashManagerPin('12ab')).rejects.toThrow('PIN must be 4–6 digits')

    expect(() => assertValidManagerPin('abc')).toThrow('PIN must be 4–6 digits')
    expect(await verifyManagerPin('abc', '$2a$10$invalidhashvalue000000000000')).toBe(
      false
    )
  })
})
