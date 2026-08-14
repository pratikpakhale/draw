import type { Metadata } from 'next'
import Link from 'next/link'
import { BRAND } from '@/lib/brand'

export const metadata: Metadata = {
  title: 'Not found',
  robots: { index: false, follow: false },
}

/**
 * Also what a revoked share link lands on, which is why the copy does not
 * assume the address was wrong.
 */
export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-sm text-center">
        <span className="mx-auto block size-6 rounded-md bg-accent" aria-hidden />
        <h1 className="mt-6 text-lg font-semibold tracking-tight">
          Nothing here
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted text-balance">
          This page does not exist, or the link that pointed at it is no longer
          being shared.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          Go to {BRAND}
        </Link>
      </div>
    </main>
  )
}
