export const queryKeys = {
  auth: {
    session: () => ['auth', 'session'] as const,
    profile: () => ['auth', 'profile'] as const,
  },
  catalog: {
    all: () => ['catalog'] as const,
    products: (params?: object) => ['catalog', 'products', params] as const,
    categories: () => ['catalog', 'categories'] as const,
    taxRates: () => ['catalog', 'tax-rates'] as const,
    brands: () => ['catalog', 'brands'] as const,
    uoms: () => ['catalog', 'uoms'] as const,
  },
  inventory: {
    all: () => ['inventory'] as const,
    stock: (params?: object) => ['inventory', 'stock', params] as const,
    movements: (params?: object) => ['inventory', 'movements', params] as const,
  },
  pos: {
    all: () => ['pos'] as const,
    session: () => ['pos', 'cash-session'] as const,
    products: (params?: object) => ['pos', 'products', params] as const,
  },
  customers: {
    all: () => ['customers'] as const,
    list: (params?: object) => ['customers', 'list', params] as const,
  },
  purchasing: {
    all: () => ['purchasing'] as const,
    suppliers: () => ['purchasing', 'suppliers'] as const,
    orders: (params?: object) => ['purchasing', 'orders', params] as const,
  },
  transactions: {
    all: () => ['transactions'] as const,
    list: (params?: object) => ['transactions', 'list', params] as const,
    detail: (id: string) => ['transactions', 'detail', id] as const,
  },
  reports: {
    all: () => ['reports'] as const,
  },
  dashboard: {
    all: () => ['dashboard'] as const,
  },
  users: {
    all: () => ['users'] as const,
    list: (includeDeactivated: boolean) =>
      ['users', 'list', { includeDeactivated }] as const,
  },
} as const
