export const PERMISSIONS = {
  products: {
    read: 'products:read',
    write: 'products:write',
    delete: 'products:delete',
    pricing: 'products:pricing',
    cost: 'products:cost',
  },
  inventory: { read: 'inventory:read', adjust: 'inventory:adjust' },
  pos: { sell: 'pos:sell', void: 'pos:void' },
  returns: { create: 'returns:create', approve: 'returns:approve' },
  receipts: { read: 'receipts:read', issue: 'receipts:issue' },
  customers: { read: 'customers:read', write: 'customers:write' },
  reports: { read: 'reports:read', export: 'reports:export' },
  settings: { read: 'settings:read', write: 'settings:write' },
  users: {
    read: 'users:read',
    create: 'users:create',
    update: 'users:update',
    deactivate: 'users:deactivate',
    resetPassword: 'users:reset_password',
  },
  roles: { read: 'roles:read', updatePermissions: 'roles:update_permissions' },
  system: { manageAdmins: 'system:manage_admins', audit: 'system:audit' },
  taxRates: { read: 'tax_rates:read', write: 'tax_rates:write' },
} as const

type ValueOf<T> = T[keyof T]
type NestedPermissionValue<T> = T extends string
  ? T
  : ValueOf<{ [K in keyof T]: NestedPermissionValue<T[K]> }>

export type PermissionKey = NestedPermissionValue<typeof PERMISSIONS>

/** Static admin JWT permissions (matches custom_access_token_hook admin branch). */
export const ADMIN_STATIC_PERMISSIONS = [
  PERMISSIONS.products.read,
  PERMISSIONS.products.write,
  PERMISSIONS.products.delete,
  PERMISSIONS.products.pricing,
  PERMISSIONS.products.cost,
  PERMISSIONS.taxRates.read,
  PERMISSIONS.taxRates.write,
  PERMISSIONS.inventory.read,
  PERMISSIONS.inventory.adjust,
  PERMISSIONS.pos.sell,
  PERMISSIONS.pos.void,
  PERMISSIONS.returns.create,
  PERMISSIONS.returns.approve,
  PERMISSIONS.receipts.read,
  PERMISSIONS.receipts.issue,
  PERMISSIONS.customers.read,
  PERMISSIONS.customers.write,
  PERMISSIONS.reports.read,
  PERMISSIONS.reports.export,
  PERMISSIONS.settings.read,
  PERMISSIONS.settings.write,
  PERMISSIONS.users.read,
  PERMISSIONS.users.create,
  PERMISSIONS.users.update,
  PERMISSIONS.users.deactivate,
  PERMISSIONS.users.resetPassword,
  PERMISSIONS.roles.read,
  PERMISSIONS.roles.updatePermissions,
] as const satisfies readonly PermissionKey[]

export function permissionsInclude(perms: string[], key: string): boolean {
  return perms.includes(key)
}
