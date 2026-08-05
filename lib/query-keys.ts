export const queryKeys = {
  auth: {
    session: () => ['auth', 'session'] as const,
    profile: () => ['auth', 'profile'] as const,
  },
} as const
