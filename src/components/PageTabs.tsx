'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  MoreHorizontal,
  Pencil,
  Plus,
  Share2,
  Trash2,
} from 'lucide-react'
import { sceneKey, sceneQuery } from '@/lib/queries'
import type { Board } from '@/lib/types'
import { livePages } from '@/lib/workspace-doc'
import { useSidebar } from '@/store/sidebar'
import { useWorkspace } from '@/store/workspace'
import { ConfirmDialog } from './ConfirmDialog'
import { EditableTitle } from './EditableTitle'
import { Menu } from './Menu'
import { ShareDialog } from './ShareDialog'

/**
 * Excalidraw has no page concept — a page here is a separate scene, and this
 * strip is what swaps between them. The board title sits alongside so the
 * canvas is never anonymous.
 */
export function PageTabs({
  board,
  activePageId,
}: {
  board: Board
  activePageId: string
}) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const createPage = useWorkspace((state) => state.createPage)
  const renamePage = useWorkspace((state) => state.renamePage)
  const deletePage = useWorkspace((state) => state.deletePage)
  const movePage = useWorkspace((state) => state.movePage)
  const collapsed = useSidebar((state) => state.collapsed)

  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const [sharingId, setSharingId] = useState<string | null>(null)

  const pages = livePages(board)
  const doomed = pages.find((page) => page.id === pendingDelete)
  const shared = pages.find((page) => page.id === sharingId)

  const addPage = () => {
    const page = createPage(board.id)
    if (!page) return
    setRenamingId(page.id)
    router.push(`/app/${board.id}/${page.id}`)
  }

  const confirmDelete = () => {
    if (!pendingDelete) return
    const index = pages.findIndex((page) => page.id === pendingDelete)
    const next = pages[index + 1] ?? pages[index - 1]

    deletePage(board.id, pendingDelete)
    queryClient.removeQueries({ queryKey: sceneKey(pendingDelete) })
    setPendingDelete(null)

    if (pendingDelete !== activePageId) return
    // Deleting the open page has to land somewhere; the neighbour is the least
    // surprising place, and an empty board falls back to the board route.
    router.replace(next ? `/app/${board.id}/${next.id}` : `/app/${board.id}`)
  }

  return (
    <div
      // Room for the floating sidebar button when the board list is hidden.
      className={`flex items-center gap-2 border-b border-line bg-surface py-1.5 pr-3 ${
        collapsed ? 'pl-11' : 'pl-3'
      }`}
    >
      <span className="shrink-0 truncate pr-1 text-sm font-medium tracking-tight">
        {board.title}
      </span>
      <span className="h-4 w-px shrink-0 bg-line" aria-hidden />

      <div
        role="tablist"
        aria-label="Pages"
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
      >
        {pages.map((page, index) => {
          const active = page.id === activePageId
          return (
            <div key={page.id} className="group/page relative shrink-0">
              <Link
                href={`/app/${board.id}/${page.id}`}
                role="tab"
                aria-selected={active}
                // By the time the click lands the scene is usually already in
                // the cache, so switching pages never shows a loading state.
                onPointerEnter={() => {
                  void queryClient.prefetchQuery(sceneQuery(page.id))
                }}
                onFocus={() => {
                  void queryClient.prefetchQuery(sceneQuery(page.id))
                }}
                onDoubleClick={(event) => {
                  event.preventDefault()
                  setRenamingId(page.id)
                }}
                className={`flex max-w-52 items-center rounded-lg py-1 pr-7 pl-2.5 text-sm transition-colors ${
                  active
                    ? 'bg-accent-soft font-medium text-ink'
                    : 'text-muted hover:bg-raised hover:text-ink'
                }`}
              >
                {page.shareId ? (
                  <Share2
                    className="mr-1.5 size-3 shrink-0 text-accent"
                    aria-label="Shared"
                  />
                ) : null}
                <EditableTitle
                  value={page.title}
                  editing={renamingId === page.id}
                  onCommit={(next) => {
                    renamePage(board.id, page.id, next)
                    setRenamingId(null)
                  }}
                  onCancel={() => setRenamingId(null)}
                  className="min-w-0 truncate"
                />
              </Link>

              <div className="absolute top-0.5 right-0.5 opacity-0 transition-opacity group-hover/page:opacity-100 focus-within:opacity-100 has-[:popover-open]:opacity-100">
                <Menu
                  align="left"
                  trigger={({ toggle }) => (
                    <button
                      type="button"
                      onClick={toggle}
                      aria-label={`Actions for ${page.title}`}
                      className="rounded p-0.5 text-muted transition-colors hover:bg-line hover:text-ink"
                    >
                      <MoreHorizontal className="size-3.5" aria-hidden />
                    </button>
                  )}
                  items={[
                    {
                      label: 'Rename',
                      icon: Pencil,
                      onSelect: () => setRenamingId(page.id),
                    },
                    {
                      label: 'Move left',
                      icon: ArrowLeft,
                      disabled: index === 0,
                      onSelect: () => movePage(board.id, page.id, -1),
                    },
                    {
                      label: 'Move right',
                      icon: ArrowRight,
                      disabled: index === pages.length - 1,
                      onSelect: () => movePage(board.id, page.id, 1),
                    },
                    {
                      label: page.shareId ? 'Manage link' : 'Share page',
                      icon: Share2,
                      onSelect: () => setSharingId(page.id),
                    },
                    {
                      label: 'Delete page',
                      icon: Trash2,
                      danger: true,
                      disabled: pages.length === 1,
                      onSelect: () => setPendingDelete(page.id),
                    },
                  ]}
                />
              </div>
            </div>
          )
        })}

        <button
          type="button"
          onClick={addPage}
          aria-label="New page"
          title="New page"
          className="shrink-0 rounded-lg p-1.5 text-muted transition-colors hover:bg-raised hover:text-ink"
        >
          <Plus className="size-4" aria-hidden />
        </button>
      </div>

      <ShareDialog
        open={Boolean(shared)}
        target={shared ? { boardId: board.id, pageId: shared.id } : null}
        title={shared?.title ?? ''}
        shareId={shared?.shareId}
        onClose={() => setSharingId(null)}
      />

      <ConfirmDialog
        open={Boolean(doomed)}
        title={`Delete "${doomed?.title ?? ''}"?`}
        body="Everything drawn on this page will be removed. This cannot be undone."
        confirmLabel="Delete page"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  )
}
