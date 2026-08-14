'use client'

import { create } from 'zustand'
import { newId } from '@/lib/ids'
import type { Board, Page, WorkspaceDoc } from '@/lib/types'
import { EMPTY_WORKSPACE, normalizeWorkspace } from '@/lib/workspace-doc'
import { useSaveStatus } from './save-status'

type WorkspaceStore = {
  doc: WorkspaceDoc
  status: 'loading' | 'ready' | 'error'
  error: string | null

  hydrate: () => Promise<void>
  createBoard: (title?: string) => Board
  renameBoard: (boardId: string, title: string) => void
  deleteBoard: (boardId: string) => void
  moveBoard: (boardId: string, delta: number) => void

  createPage: (boardId: string, title?: string) => Page | null
  renamePage: (boardId: string, pageId: string, title: string) => void
  deletePage: (boardId: string, pageId: string) => void
  movePage: (boardId: string, pageId: string, delta: number) => void

  share: (target: ShareTarget) => Promise<string>
  revoke: (target: ShareTarget, shareId: string) => Promise<void>
}

/** What a link points at: a whole board, or one page of it. */
export type ShareTarget = { boardId: string; pageId?: string }

/**
 * Bumped on every local mutation. A save that finishes against a stale revision
 * must not adopt the server's reply, or an edit made while the request was in
 * flight would be silently rolled back.
 */
let revision = 0
let flushTimer: ReturnType<typeof setTimeout> | null = null
let queue: Promise<void> = Promise.resolve()

const FLUSH_DELAY = 500

function reorder<T>(items: T[], index: number, delta: number) {
  const target = index + delta
  if (index < 0 || target < 0 || target >= items.length) return items
  const next = items.slice()
  const [moved] = next.splice(index, 1)
  next.splice(target, 0, moved)
  return next
}

export const useWorkspace = create<WorkspaceStore>((set, get) => {
  /** Apply a local change, stamp it, and schedule a save. */
  function edit(update: (doc: WorkspaceDoc) => WorkspaceDoc) {
    revision += 1
    set((state) => ({ doc: { ...update(state.doc), updatedAt: Date.now() } }))
    useSaveStatus.getState().report('saving')
    scheduleFlush()
  }

  function scheduleFlush() {
    if (flushTimer) clearTimeout(flushTimer)
    flushTimer = setTimeout(() => {
      flushTimer = null
      void flush()
    }, FLUSH_DELAY)
  }

  function flush() {
    queue = queue.then(async () => {
      const sentAt = revision
      const body = JSON.stringify(get().doc)
      try {
        const response = await fetch('/api/workspace', {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body,
        })
        if (!response.ok) throw new Error(await readError(response))

        const merged = normalizeWorkspace(await response.json())
        // Only adopt the merge if nothing changed while it was in flight;
        // otherwise the newer local doc stands and another flush is already due.
        if (revision === sentAt) set({ doc: merged, error: null })
        useSaveStatus.getState().report('saved')
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Could not save.'
        set({ error: message })
        useSaveStatus.getState().report('error', message)
      }
    })
    return queue
  }

  function updateBoard(
    doc: WorkspaceDoc,
    boardId: string,
    update: (board: Board) => Board,
  ): WorkspaceDoc {
    return {
      ...doc,
      boards: doc.boards.map((board) =>
        board.id === boardId ? update(board) : board,
      ),
    }
  }

  /** Write a share id (or clear it) onto the board or page it belongs to. */
  function stampShare(
    doc: WorkspaceDoc,
    { boardId, pageId }: ShareTarget,
    shareId: string | undefined,
  ) {
    const now = Date.now()
    return updateBoard(doc, boardId, (board) =>
      pageId
        ? {
            ...board,
            pages: board.pages.map((page) =>
              page.id === pageId ? { ...page, shareId, updatedAt: now } : page,
            ),
          }
        : { ...board, shareId, updatedAt: now },
    )
  }

  return {
    doc: EMPTY_WORKSPACE,
    status: 'loading',
    error: null,

    hydrate: async () => {
      set({ status: 'loading' })
      try {
        const response = await fetch('/api/workspace')
        if (!response.ok) throw new Error(await readError(response))
        set({
          doc: normalizeWorkspace(await response.json()),
          status: 'ready',
          error: null,
        })
      } catch (error) {
        set({
          status: 'error',
          error:
            error instanceof Error ? error.message : 'Could not load boards.',
        })
      }
    },

    createBoard: (title = 'New board') => {
      const now = Date.now()
      const page: Page = {
        id: newId(),
        title: 'Page 1',
        createdAt: now,
        updatedAt: now,
      }
      const board: Board = {
        id: newId(),
        title,
        createdAt: now,
        updatedAt: now,
        pages: [page],
      }
      edit((doc) => ({ ...doc, boards: [board, ...doc.boards] }))
      return board
    },

    renameBoard: (boardId, title) =>
      edit((doc) =>
        updateBoard(doc, boardId, (board) => ({
          ...board,
          title: title.trim() || board.title,
          updatedAt: Date.now(),
        })),
      ),

    deleteBoard: (boardId) => {
      const board = get().doc.boards.find((entry) => entry.id === boardId)
      edit((doc) =>
        updateBoard(doc, boardId, (entry) => ({
          ...entry,
          deletedAt: Date.now(),
          updatedAt: Date.now(),
        })),
      )
      // The tombstone is what other tabs read; the canvases can go now.
      for (const page of board?.pages ?? []) {
        if (page.deletedAt) continue
        void fetch(`/api/pages/${page.id}`, { method: 'DELETE' }).catch(() => {})
      }
    },

    moveBoard: (boardId, delta) =>
      edit((doc) => ({
        ...doc,
        boards: reorder(
          doc.boards,
          doc.boards.findIndex((board) => board.id === boardId),
          delta,
        ),
      })),

    createPage: (boardId, title) => {
      const board = get().doc.boards.find((entry) => entry.id === boardId)
      if (!board) return null

      const now = Date.now()
      const live = board.pages.filter((page) => !page.deletedAt).length
      const page: Page = {
        id: newId(),
        title: title?.trim() || `Page ${live + 1}`,
        createdAt: now,
        updatedAt: now,
      }
      edit((doc) =>
        updateBoard(doc, boardId, (entry) => ({
          ...entry,
          pages: [...entry.pages, page],
          updatedAt: now,
        })),
      )
      return page
    },

    renamePage: (boardId, pageId, title) =>
      edit((doc) =>
        updateBoard(doc, boardId, (board) => ({
          ...board,
          pages: board.pages.map((page) =>
            page.id === pageId
              ? {
                  ...page,
                  title: title.trim() || page.title,
                  updatedAt: Date.now(),
                }
              : page,
          ),
        })),
      ),

    deletePage: (boardId, pageId) => {
      edit((doc) =>
        updateBoard(doc, boardId, (board) => ({
          ...board,
          pages: board.pages.map((page) =>
            page.id === pageId
              ? { ...page, deletedAt: Date.now(), updatedAt: Date.now() }
              : page,
          ),
        })),
      )
      // The tombstone is what other tabs read; the canvas itself can go now.
      void fetch(`/api/pages/${pageId}`, { method: 'DELETE' }).catch(() => {})
    },

    movePage: (boardId, pageId, delta) =>
      edit((doc) =>
        updateBoard(doc, boardId, (board) => ({
          ...board,
          pages: reorder(
            board.pages,
            board.pages.findIndex((page) => page.id === pageId),
            delta,
          ),
        })),
      ),

    /**
     * The id is minted by the server, so this cannot be optimistic. Recording it
     * locally afterwards matters anyway: the next save sends the whole document,
     * and a copy that had never heard of the link would merge the link away.
     */
    share: async (target) => {
      const response = await fetch('/api/share', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          kind: target.pageId ? 'page' : 'board',
          boardId: target.boardId,
          pageId: target.pageId,
        }),
      })
      if (!response.ok) throw new Error(await readError(response))

      const { shareId } = (await response.json()) as { shareId: string }
      edit((doc) => stampShare(doc, target, shareId))
      return shareId
    },

    revoke: async (target, shareId) => {
      const response = await fetch(`/api/share/${shareId}`, {
        method: 'DELETE',
      })
      if (!response.ok) throw new Error(await readError(response))
      edit((doc) => stampShare(doc, target, undefined))
    },
  }
})

async function readError(response: Response) {
  try {
    const body = await response.json()
    if (body && typeof body.error === 'string') return body.error
  } catch {
    // Fall through to the status line.
  }
  return `Request failed (${response.status}).`
}
