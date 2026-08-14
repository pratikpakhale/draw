'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { sceneQuery, searchQuery } from '@/lib/queries'
import type { SearchDoc } from '@/lib/types'
import { useWorkspace } from '@/store/workspace'

const MAX_RESULTS = 40
const SNIPPET_PADDING = 40
/** A stable empty index, so a pending fetch does not invalidate the filter memo. */
const NO_ENTRIES: SearchDoc['entries'] = {}

type Result = {
  boardId: string
  boardTitle: string
  pageId: string
  pageTitle: string
  snippet: string | null
  updatedAt: number
}

/**
 * Search runs entirely in the browser against one small index blob: the whole
 * point of writing that index on save is that finding a page later never costs
 * a round trip per board.
 */
export function SearchDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const doc = useWorkspace((state) => state.doc)

  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)

  // Kept warm between openings; a stale index only ever costs a missed hit, so
  // it refreshes in the background rather than behind a spinner.
  const { data } = useQuery({ ...searchQuery(), enabled: open })
  const index = data?.entries ?? NO_ENTRIES

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open) {
      if (!element.open) element.showModal()
      setQuery('')
      setActive(0)
    } else if (element.open) {
      element.close()
    }
  }, [open])

  const pages = useMemo(() => {
    const entries: Result[] = []
    for (const board of doc.boards) {
      if (board.deletedAt) continue
      for (const page of board.pages) {
        if (page.deletedAt) continue
        entries.push({
          boardId: board.id,
          boardTitle: board.title,
          pageId: page.id,
          pageTitle: page.title,
          snippet: null,
          updatedAt: page.updatedAt,
        })
      }
    }
    return entries.sort((a, b) => b.updatedAt - a.updatedAt)
  }, [doc])

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return pages.slice(0, MAX_RESULTS)

    const matches: Result[] = []
    for (const page of pages) {
      const inTitle =
        page.pageTitle.toLowerCase().includes(needle) ||
        page.boardTitle.toLowerCase().includes(needle)
      const text = index[page.pageId]?.text ?? ''
      const at = text.toLowerCase().indexOf(needle)

      if (!inTitle && at === -1) continue
      matches.push({
        ...page,
        snippet: at === -1 ? null : snippet(text, at, needle.length),
      })
      if (matches.length === MAX_RESULTS) break
    }
    return matches
  }, [index, pages, query])

  const go = (result: Result | undefined) => {
    if (!result) return
    onClose()
    router.push(`/app/${result.boardId}/${result.pageId}`)
  }

  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === dialog.current) onClose()
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          const delta = event.key === 'ArrowDown' ? 1 : -1
          setActive((current) => {
            if (results.length === 0) return 0
            return (current + delta + results.length) % results.length
          })
        }
        if (event.key === 'Enter') {
          event.preventDefault()
          go(results[active])
        }
      }}
      aria-label="Search pages"
      className="mx-auto mt-[12vh] w-[min(38rem,calc(100vw-2rem))] rounded-card border border-line bg-surface p-0 text-ink backdrop:bg-black/40"
    >
      <div className="flex items-center gap-2.5 border-b border-line px-4">
        <Search className="size-4 shrink-0 text-muted" aria-hidden />
        <input
          // The dialog exists to take this input, so it takes the focus too.
          autoFocus
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActive(0)
          }}
          placeholder="Search pages and their text…"
          aria-label="Search pages"
          className="w-full bg-transparent py-3.5 text-sm outline-none placeholder:text-muted"
        />
      </div>

      {results.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-muted">
          {query.trim() ? 'Nothing matches that.' : 'No pages yet.'}
        </p>
      ) : (
        <ul className="max-h-[52vh] overflow-y-auto p-1.5">
          {results.map((result, position) => (
            <li key={result.pageId}>
              <button
                type="button"
                onClick={() => go(result)}
                onPointerMove={() => setActive(position)}
                onPointerEnter={() => {
                  void queryClient.prefetchQuery(sceneQuery(result.pageId))
                }}
                className={`w-full rounded-lg px-2.5 py-2 text-left transition-colors ${
                  position === active ? 'bg-raised' : ''
                }`}
              >
                <span className="flex items-baseline gap-2">
                  <span className="truncate text-sm font-medium">
                    {result.pageTitle}
                  </span>
                  <span className="truncate font-mono text-[11px] text-muted">
                    {result.boardTitle}
                  </span>
                </span>
                {result.snippet ? (
                  <span className="mt-0.5 block truncate text-xs text-muted">
                    {result.snippet}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex justify-between border-t border-line px-4 py-2 font-mono text-[11px] text-muted">
        <span>↑↓ to move · ↵ to open</span>
        <span>esc to close</span>
      </div>
    </dialog>
  )
}

/** A window of the indexed text around the hit, with the line breaks flattened. */
function snippet(text: string, at: number, length: number) {
  const start = Math.max(0, at - SNIPPET_PADDING)
  const end = Math.min(text.length, at + length + SNIPPET_PADDING)
  const body = text.slice(start, end).replace(/\s+/g, ' ').trim()
  return `${start > 0 ? '…' : ''}${body}${end < text.length ? '…' : ''}`
}
