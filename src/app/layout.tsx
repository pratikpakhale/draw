import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import Script from 'next/script'
import { Geist_Mono, Inter } from 'next/font/google'
import { ClerkProvider } from '@clerk/nextjs'
import { BRAND, DEFAULT_TITLE, DESCRIPTION, SITE_URL, TAGLINE } from '@/lib/brand'
import { CLERK_APPEARANCE } from '@/lib/clerk-appearance'
import { Setup } from '@/components/Setup'
import './globals.css'

const sans = Inter({ subsets: ['latin'], variable: '--font-inter' })
const mono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' })

export const metadata: Metadata = {
  metadataBase: SITE_URL ? new URL(SITE_URL) : null,
  title: {
    default: DEFAULT_TITLE,
    template: `%s — ${BRAND}`,
  },
  description: DESCRIPTION,
  applicationName: BRAND,
  keywords: [
    'whiteboard',
    'excalidraw',
    'infinite canvas',
    'diagrams',
    'sketching',
    'note taking',
  ],
  alternates: { canonical: '/' },
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    title: BRAND,
    capable: true,
    statusBarStyle: 'black-translucent',
  },
  other: { 'mobile-web-app-capable': 'yes' },
  openGraph: {
    type: 'website',
    siteName: BRAND,
    title: DEFAULT_TITLE,
    description: DESCRIPTION,
    url: '/',
    locale: 'en_GB',
  },
  twitter: {
    card: 'summary_large_image',
    title: DEFAULT_TITLE,
    description: DESCRIPTION,
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbfbfa' },
    { media: '(prefers-color-scheme: dark)', color: '#131315' },
  ],
  width: 'device-width',
  initialScale: 1,
  // The canvas owns pinch-zoom; letting the page zoom too fights every gesture.
  maximumScale: 1,
  userScalable: false,
}

/*
 * Resolves the theme before first paint. Rendering light and correcting on
 * hydration would flash a white canvas at anyone working in the dark.
 */
const THEME_SCRIPT = `try{var t=localStorage.getItem('draw-theme');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme='light';}`

const STRUCTURED_DATA = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: BRAND,
  alternateName: `${BRAND} — ${TAGLINE}`,
  applicationCategory: 'DesignApplication',
  operatingSystem: 'Any',
  description: DESCRIPTION,
  ...(SITE_URL ? { url: SITE_URL } : {}),
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
}

const REQUIRED_KEYS = [
  'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY',
  'CLERK_SECRET_KEY',
  'BLOB_READ_WRITE_TOKEN',
]

export default function RootLayout({ children }: { children: ReactNode }) {
  const missing = REQUIRED_KEYS.filter((key) => !process.env[key])

  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <head>
        <script
          // Must run before paint, so it is inlined rather than routed through
          // next/script, which defers even `beforeInteractive` in the App Router.
          dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
        />
      </head>
      <body className="min-h-dvh">
        <Script id="excalidraw-assets" strategy="beforeInteractive">
          {`window.EXCALIDRAW_ASSET_PATH='/';`}
        </Script>
        {missing.length ? (
          <Setup missing={missing} />
        ) : (
          <ClerkProvider appearance={CLERK_APPEARANCE}>{children}</ClerkProvider>
        )}
      </body>
    </html>
  )
}
