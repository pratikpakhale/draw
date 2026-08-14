'use client'

import dynamic from 'next/dynamic'
import { useQuery } from '@tanstack/react-query'
import { sceneQuery } from '@/lib/queries'

/**
 * Excalidraw touches `window` at module scope, so it can only ever load in the
 * browser. Keeping the boundary in its own file means the page tree stays a
 * server component.
 */
const CanvasSurface = dynamic(
  () => import('./CanvasSurface').then((module) => module.CanvasSurface),
  { ssr: false },
)

export function Canvas({
  pageId,
  boardId,
  pageTitle,
}: {
  pageId: string
  boardId: string
  pageTitle: string
}) {
  // Cached scenes make a page switch instant; only a page this browser has
  // never opened ever reaches the loading state below.
  const { data, error, isFetching, refetch } = useQuery(sceneQuery(pageId))

  if (error && !data) {
    return (
      <div className="grid h-full place-items-center px-6">
        <div className="max-w-sm text-center">
          <p className="text-sm text-muted">
            {error instanceof Error ? error.message : 'Could not open this page.'}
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
    )
  }

  if (!data) {
    return (
      <div className="grid h-full place-items-center">
        <span className="font-mono text-xs tracking-wider text-muted">
          Opening…
        </span>
      </div>
    )
  }

  // Remounting per page is deliberate: Excalidraw owns its scene once mounted,
  // so a fresh instance is the only clean way to swap pages.
  return (
    <CanvasSurface
      key={pageId}
      pageId={pageId}
      boardId={boardId}
      pageTitle={pageTitle}
      initial={data}
    />
  )
}
