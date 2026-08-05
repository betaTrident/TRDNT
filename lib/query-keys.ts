export const queryKeys = {
  auth: {
    session: () => ['auth', 'session'] as const,
    profile: () => ['auth', 'profile'] as const,
  },
  users: {
    list: (includeDeactivated: boolean) =>
      ['users', 'list', { includeDeactivated }] as const,
  },
} as const
