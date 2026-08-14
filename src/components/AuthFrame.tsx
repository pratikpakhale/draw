import Link from 'next/link'
import type { ReactNode } from 'react'
import { BRAND } from '@/lib/brand'

export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-8 px-6 py-16">
      <Link
        href="/"
        className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight"
      >
        <span className="size-6 rounded-lg bg-accent" aria-hidden />
        {BRAND}
      </Link>
      {children}
    </div>
  )
}
