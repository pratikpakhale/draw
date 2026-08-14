'use client'

import { useState } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BRAND } from '@/lib/brand'
import { sharedSceneQuery } from '@/lib/queries'
import type { ShareManifest } from '@/lib/types'
import { ThemeToggle } from './ThemeToggle'

const SharedCanvas = dynamic(
  () => import('./SharedCanvas').then((module) => module.SharedCanvas),
  { ssr: false },
)

/**
 * What a link opens: the drawing, a strip for the other pages when a whole
 * board was shared, and nothing else. No workspace, no account, no editing —
 * a reader never needs to know an app exists behind it.
 */
export function SharedBoard({
  shareId,
  manifest,
}: {
  shareId: string
  manifest: ShareManifest
}) {
  const queryClient = useQueryClient()
  const [activeId, setActiveId] = useState(manifest.pages[0].id)

  const active = manifest.pages.find((page) => page.id === activeId)
  const { data, error, isFetching, refetch } = useQuery(
    sharedSceneQuery(shareId, activeId),
  )

  return (
    <div className="flex h-dvh flex-col bg-paper">
      <header className="flex items-center gap-3 border-b border-line bg-surface py-1.5 pr-3 pl-3">
        <span className="shrink-0 truncate text-sm font-medium tracking-tight">
          {manifest.title}
        </span>

        {manifest.pages.length > 1 ? (
          <>
            <span className="h-4 w-px shrink-0 bg-line" aria-hidden />
            <div
              role="tablist"
              aria-label="Pages"
              className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
            >
              {manifest.pages.map((page) => (
                <button
                  key={page.id}
                  type="button"
                  role="tab"
                  aria-selected={page.id === activeId}
                  onClick={() => setActiveId(page.id)}
                  // Reading a shared board is mostly clicking through it, so the
                  // next page is usually already loaded by the time it is asked for.
                  onPointerEnter={() => {
                    void queryClient.prefetchQuery(
                      sharedSceneQuery(shareId, page.id),
                    )
                  }}
                  className={`max-w-52 shrink-0 truncate rounded-lg px-2.5 py-1 text-sm transition-colors ${
                    page.id === activeId
                      ? 'bg-accent-soft font-medium text-ink'
                      : 'text-muted hover:bg-raised hover:text-ink'
                  }`}
                >
                  {page.title}
                </button>
              ))}
            </div>
          </>
        ) : (
          <span className="flex-1" />
        )}

        <span className="shrink-0 rounded-md bg-raised px-2 py-0.5 font-mono text-[11px] tracking-wide text-muted">
          view only
        </span>
        <ThemeToggle />
        <Link
          href="/"
          className="shrink-0 rounded-lg px-2.5 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-raised hover:text-ink"
        >
          {BRAND}
        </Link>
      </header>

      <main className="min-h-0 flex-1">
        {error && !data ? (
          <div className="grid h-full place-items-center px-6">
            <div className="max-w-sm text-center">
              <p className="text-sm text-muted">
                {error instanceof Error
                  ? error.message
                  : 'Could not open this page.'}
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                disabled={isFetching}
                className="mt-4 rounded-lg border border-line px-3.5 py-1.5 text-sm font-medium transition-colors hover:bg-raised disabled:opacity-50"
              >
                Try again
              </button>
            </div>
          </div>
        ) : data ? (
          // Excalidraw owns its scene once mounted, so each page gets its own.
          <SharedCanvas
            key={activeId}
            scene={data}
            title={active?.title ?? manifest.title}
          />
        ) : (
          <div className="grid h-full place-items-center">
            <span className="font-mono text-xs tracking-wider text-muted">
              Opening…
            </span>
          </div>
        )}
      </main>
    </div>
  )
}
