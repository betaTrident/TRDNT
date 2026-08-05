import { describe, expect, it } from 'vitest'

import {
  ADMIN_STATIC_PERMISSIONS,
  PERMISSIONS,
  permissionsInclude,
} from '@/lib/permissions'

describe('permissions', () => {
  it('includes a permission key in a list', () => {
    const perms = ['products:read', 'pos:sell']

    expect(permissionsInclude(perms, 'products:read')).toBe(true)
    expect(permissionsInclude(perms, 'products:cost')).toBe(false)
  })

  it('exposes admin static permissions aligned with product cost access', () => {
    expect(ADMIN_STATIC_PERMISSIONS).toContain(PERMISSIONS.products.cost)
    expect(permissionsInclude([...ADMIN_STATIC_PERMISSIONS], 'products:cost')).toBe(
      true
    )
  })
})
