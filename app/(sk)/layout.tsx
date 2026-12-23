import type { Viewport } from 'next'

export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 2, userScalable: true }

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sk">
      <body className="bodyClass">{children}</body>
    </html>
  )
}
