import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { Toaster } from 'sonner'
import { TouchInteractions } from '@/components/touch-interactions'
import { QueryProvider } from './providers'
import { AuthProvider } from '@/lib/firebase/auth-context'
import { startupImages } from '@/lib/splash-screens'
import './globals.css'

const _geist = Geist({ subsets: ["latin"] });
const _geistMono = Geist_Mono({ subsets: ["latin"] });

export const viewport: Viewport = {
  themeColor: '#fdf6f6',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-visual',
}

export const metadata: Metadata = {
  title: 'PitStop · Tu auto, siempre en control',
  description: 'Registra y gestiona el mantenimiento de tu auto o tu moto',
  generator: 'Next.js',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'PitStop',
    startupImage: startupImages,
  },
  // Next only emits the unprefixed `mobile-web-app-capable`; iOS needs this one to
  // show the launch images.
  other: { 'apple-mobile-web-app-capable': 'yes' },
  icons: {
    icon: [
      { url: '/icon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es">
      <body className={`font-sans antialiased`}>
        <main className="pwa-orientation-notice">
          <h1 className="text-lg font-semibold">Volvé a poner el celular en vertical</h1>
        </main>
        <TouchInteractions />
        <AuthProvider>
          <QueryProvider>
            {children}
            <Toaster
              position="top-center"
              offset={{ top: "calc(var(--app-header-inset) + 12px)" }}
              mobileOffset={{ top: "calc(var(--app-header-inset) + 12px)" }}
              richColors
              toastOptions={{ className: "glass-strong !rounded-2xl" }}
            />
            <Analytics />
          </QueryProvider>
        </AuthProvider>
      </body>
    </html>
  )
}
