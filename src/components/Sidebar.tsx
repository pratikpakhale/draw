'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { UserButton } from '@clerk/nextjs'
import {
  ArrowDown,
  ArrowUp,
  Download,
  MoreHorizontal,
  PanelLeftClose,
  Pencil,
  Plus,
  Search,
  Share2,
  Trash2,
} from 'lucide-react'
import { BRAND } from '@/lib/brand'
import { sceneKey, sceneQuery } from '@/lib/queries'
import { livePages } from '@/lib/workspace-doc'
import { useSidebar } from '@/store/sidebar'
import { useWorkspace } from '@/store/workspace'
import { ConfirmDialog } from './ConfirmDialog'
import { EditableTitle } from './EditableTitle'
import { Menu } from './Menu'
import { SaveIndicator } from './SaveIndicator'
import { ShareDialog } from './ShareDialog'
import { ThemeToggle } from './ThemeToggle'

export function Sidebar({ onOpenSearch }: { onOpenSearch: () => void }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const params = useParams<{ boardId?: string }>()
  const activeBoardId = params?.boardId

  const doc = useWorkspace((state) => state.doc)
  const createBoard = useWorkspace((state) => state.createBoard)
  const renameBoard = useWorkspace((state) => state.renameBoard)
  const deleteBoard = useWorkspace((state) => state.deleteBoard)
  const moveBoard = useWorkspace((state) => state.moveBoard)
  const collapsed = useSidebar((state) => state.collapsed)
  const toggleSidebar = useSidebar((state) => state.toggle)

  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const [sharingId, setSharingId] = useState<string | null>(null)

  const boards = doc.boards.filter((board) => !board.deletedAt)
  const doomed = boards.find((board) => board.id === pendingDelete)
  const shared = boards.find((board) => board.id === sharingId)

  const addBoard = () => {
    const board = createBoard()
    setRenamingId(board.id)
    router.push(`/app/${board.id}/${board.pages[0].id}`)
  }

  const confirmDelete = () => {
    if (!pendingDelete) return
    const board = boards.find((entry) => entry.id === pendingDelete)
    for (const page of livePages(board)) {
      queryClient.removeQueries({ queryKey: sceneKey(page.id) })
    }
    deleteBoard(pendingDelete)
    if (pendingDelete === activeBoardId) router.replace('/app')
    setPendingDelete(null)
  }

  return (
    // Collapsing animates the width rather than unmounting, so the board list
    // does not reflow on its way out. The inner column keeps its full width
    // throughout, which is what makes that read as sliding rather than shrinking.
    <aside
      inert={collapsed}
      className={`h-full shrink-0 overflow-hidden bg-surface transition-[width] duration-200 ease-out ${
        collapsed ? 'w-0' : 'w-64 border-r border-line'
      }`}
    >
      <div className="flex h-full w-64 flex-col">
        <header className="flex items-center justify-between px-4 py-3.5">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight"
          >
            <span className="size-5 rounded-md bg-accent" aria-hidden />
            {BRAND}
          </Link>
          <div className="flex items-center gap-0.5">
            <ThemeToggle />
            <button
              type="button"
              onClick={toggleSidebar}
              title="Hide sidebar (⌘B)"
              aria-label="Hide sidebar"
              className="rounded-lg p-1.5 text-muted transition-colors hover:bg-raised hover:text-ink"
            >
              <PanelLeftClose className="size-4" aria-hidden />
            </button>
          </div>
        </header>

        <div className="flex gap-1.5 px-3 pb-3">
          <button
            type="button"
            onClick={addBoard}
            className="flex flex-1 items-center gap-2 rounded-lg bg-raised px-2.5 py-1.5 text-sm font-medium transition-colors hover:bg-line"
          >
            <Plus className="size-4" aria-hidden />
            New board
          </button>
          <button
            type="button"
            onClick={onOpenSearch}
            title="Search all boards (⌘K)"
            aria-label="Search all boards"
            className="rounded-lg bg-raised p-2 transition-colors hover:bg-line"
          >
            <Search className="size-4" aria-hidden />
          </button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
          {boards.length === 0 ? (
            <p className="px-2 py-8 text-center text-sm text-muted text-balance">
              No boards yet. Make one and start sketching.
            </p>
          ) : (
            <ul className="space-y-0.5">
              {boards.map((board, index) => {
                const active = board.id === activeBoardId
                const pages = livePages(board)
                return (
                  <li key={board.id} className="group/board relative">
                    <Link
                      href={`/app/${board.id}${pages[0] ? `/${pages[0].id}` : ''}`}
                      onPointerEnter={() => {
                        if (pages[0]) {
                          void queryClient.prefetchQuery(sceneQuery(pages[0].id))
                        }
                      }}
                      onDoubleClick={(event) => {
                        event.preventDefault()
                        setRenamingId(board.id)
                      }}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center gap-2 rounded-lg py-1.5 pr-8 pl-2.5 text-sm transition-colors ${
                        active
                          ? 'bg-accent-soft font-medium text-ink'
                          : 'hover:bg-raised'
                      }`}
                    >
                      <EditableTitle
                        value={board.title}
                        editing={renamingId === board.id}
                        onCommit={(next) => {
                          renameBoard(board.id, next)
                          setRenamingId(null)
                        }}
                        onCancel={() => setRenamingId(null)}
                        className="min-w-0 flex-1 truncate"
                      />
                      {board.shareId ? (
                        <Share2
                          className="size-3 shrink-0 text-accent"
                          aria-label="Shared"
                        />
                      ) : null}
                      <span className="shrink-0 font-mono text-[11px] text-muted">
                        {pages.length}
                      </span>
                    </Link>

                    <div className="absolute top-1 right-1 opacity-0 transition-opacity group-hover/board:opacity-100 focus-within:opacity-100 has-[:popover-open]:opacity-100">
                      <Menu
                        trigger={({ toggle }) => (
                          <button
                            type="button"
                            onClick={toggle}
                            aria-label={`Actions for ${board.title}`}
                            className="rounded-md p-1 text-muted transition-colors hover:bg-line hover:text-ink"
                          >
                            <MoreHorizontal className="size-4" aria-hidden />
                          </button>
                        )}
                        items={[
                          {
                            label: 'Rename',
                            icon: Pencil,
                            onSelect: () => setRenamingId(board.id),
                          },
                          {
                            label: 'Move up',
                            icon: ArrowUp,
                            disabled: index === 0,
                            onSelect: () => moveBoard(board.id, -1),
                          },
                          {
                            label: 'Move down',
                            icon: ArrowDown,
                            disabled: index === boards.length - 1,
                            onSelect: () => moveBoard(board.id, 1),
                          },
                          {
                            label: board.shareId ? 'Manage link' : 'Share board',
                            icon: Share2,
                            onSelect: () => setSharingId(board.id),
                          },
                          {
                            label: 'Delete board',
                            icon: Trash2,
                            danger: true,
                            onSelect: () => setPendingDelete(board.id),
                          },
                        ]}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </nav>

        <footer className="flex items-center gap-2 border-t border-line px-3 py-2.5">
          <UserButton />
          <SaveIndicator />
          <a
            href="/api/export"
            title="Download every board as one JSON file"
            aria-label="Export everything"
            className="ml-auto rounded-lg p-1.5 text-muted transition-colors hover:bg-raised hover:text-ink"
          >
            <Download className="size-4" aria-hidden />
          </a>
        </footer>

        <ShareDialog
          open={Boolean(shared)}
          target={shared ? { boardId: shared.id } : null}
          title={shared?.title ?? ''}
          shareId={shared?.shareId}
          onClose={() => setSharingId(null)}
        />

        <ConfirmDialog
          open={Boolean(doomed)}
          title={`Delete "${doomed?.title ?? ''}"?`}
          body={`Its ${livePages(doomed).length} page${
            livePages(doomed).length === 1 ? '' : 's'
          } and everything drawn on them will be removed. This cannot be undone.`}
          confirmLabel="Delete board"
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
      </div>
    </aside>
  )
}
