import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'

import { AppProviders } from '@/components/providers/AppProviders'

import './globals.css'

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'TRDNT',
  description: 'Serverless point-of-sale for motorcycle parts retail',
  manifest: '/manifest.json',
}

export const viewport: Viewport = {
  themeColor: '#FF5722',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}
