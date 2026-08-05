'use client'

import { ThemeProvider } from 'next-themes'
import { Toaster } from 'sonner'
import { type ReactNode } from 'react'

import { QueryProvider } from '@/components/providers/QueryProvider'

type AppProvidersProps = {
  children: ReactNode
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      storageKey="ia-theme"
      enableSystem={false}
    >
      <QueryProvider>
        {children}
        <Toaster richColors closeButton position="top-right" />
      </QueryProvider>
    </ThemeProvider>
  )
}
