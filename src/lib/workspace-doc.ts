import type { Board, Page, WorkspaceDoc } from './types'

export const EMPTY_WORKSPACE: WorkspaceDoc = {
  version: 1,
  boards: [],
  updatedAt: 0,
}

/**
 * How long a tombstone is kept. Removals are soft because a hard delete in one
 * tab is indistinguishable from a board the other tab has not heard about yet,
 * and the merge would resurrect it. Past the TTL both sides have long since
 * seen the delete, so the entry can go.
 */
const TOMBSTONE_TTL = 30 * 24 * 60 * 60 * 1000

const MAX_TITLE = 120

function text(value: unknown, fallback: string) {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim().slice(0, MAX_TITLE)
  return trimmed || fallback
}

function time(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function optionalTime(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function optionalId(value: unknown) {
  return typeof value === 'string' && value ? value : undefined
}

function normalizePage(input: unknown, now: number): Page | null {
  if (!input || typeof input !== 'object') return null
  const raw = input as Record<string, unknown>
  if (typeof raw.id !== 'string' || !raw.id) return null
  return {
    id: raw.id,
    title: text(raw.title, 'Untitled page'),
    createdAt: time(raw.createdAt, now),
    updatedAt: time(raw.updatedAt, now),
    ...(optionalTime(raw.deletedAt) ? { deletedAt: raw.deletedAt as number } : {}),
    ...(optionalId(raw.shareId) ? { shareId: raw.shareId as string } : {}),
  }
}

function normalizeBoard(input: unknown, now: number): Board | null {
  if (!input || typeof input !== 'object') return null
  const raw = input as Record<string, unknown>
  if (typeof raw.id !== 'string' || !raw.id) return null
  const pages = Array.isArray(raw.pages) ? raw.pages : []
  const seen = new Set<string>()
  return {
    id: raw.id,
    title: text(raw.title, 'Untitled board'),
    createdAt: time(raw.createdAt, now),
    updatedAt: time(raw.updatedAt, now),
    ...(optionalTime(raw.deletedAt) ? { deletedAt: raw.deletedAt as number } : {}),
    ...(optionalId(raw.shareId) ? { shareId: raw.shareId as string } : {}),
    pages: pages
      .map((page) => normalizePage(page, now))
      .filter((page): page is Page => {
        if (!page || seen.has(page.id)) return false
        seen.add(page.id)
        return true
      }),
  }
}

/**
 * Coerce anything claiming to be a workspace into the current shape. Both the
 * API and the browser run this on data they did not create, so a hand-edited
 * blob or a stale client cannot put the app into an unrenderable state.
 */
export function normalizeWorkspace(
  input: unknown,
  now = Date.now(),
): WorkspaceDoc {
  if (!input || typeof input !== 'object') return EMPTY_WORKSPACE
  const raw = input as Record<string, unknown>
  const boards = Array.isArray(raw.boards) ? raw.boards : []
  const seen = new Set<string>()
  return {
    version: 1,
    updatedAt: time(raw.updatedAt, 0),
    boards: boards
      .map((board) => normalizeBoard(board, now))
      .filter((board): board is Board => {
        if (!board || seen.has(board.id)) return false
        seen.add(board.id)
        return true
      }),
  }
}

type Entry = { id: string; updatedAt: number }

/**
 * Union two ordered lists by id, keeping the newer copy of anything in both.
 * Order comes from `primary` — the document that was written most recently —
 * with entries only the other side knows about appended in their own order.
 */
function mergeEntries<T extends Entry>(
  primary: T[],
  secondary: T[],
  mergeOne: (fromPrimary: T, fromSecondary: T) => T,
): T[] {
  const remaining = new Map(secondary.map((entry) => [entry.id, entry]))
  const merged: T[] = []

  for (const entry of primary) {
    const other = remaining.get(entry.id)
    remaining.delete(entry.id)
    merged.push(other ? mergeOne(entry, other) : entry)
  }
  for (const entry of secondary) {
    if (remaining.has(entry.id)) merged.push(entry)
  }

  return merged
}

function newer<T extends Entry>(a: T, b: T) {
  return b.updatedAt > a.updatedAt ? b : a
}

function mergeBoard(fromPrimary: Board, fromSecondary: Board): Board {
  return {
    ...newer(fromPrimary, fromSecondary),
    pages: mergeEntries(fromPrimary.pages, fromSecondary.pages, newer),
  }
}

/**
 * Combine two versions of the workspace so that neither tab's work is lost.
 * Scalar fields resolve last-write-wins on `updatedAt`; lists take the union.
 * Tombstones past the TTL are dropped here, which is the only place entries
 * ever actually leave the document.
 */
export function mergeWorkspaces(
  stored: WorkspaceDoc,
  incoming: WorkspaceDoc,
  now = Date.now(),
): WorkspaceDoc {
  const incomingIsPrimary = incoming.updatedAt >= stored.updatedAt
  const [primary, secondary] = incomingIsPrimary
    ? [incoming, stored]
    : [stored, incoming]

  const boards = mergeEntries(primary.boards, secondary.boards, mergeBoard)

  const cutoff = now - TOMBSTONE_TTL
  const kept = boards
    .filter((board) => !board.deletedAt || board.deletedAt > cutoff)
    .map((board) => ({
      ...board,
      pages: board.pages.filter(
        (page) => !page.deletedAt || page.deletedAt > cutoff,
      ),
    }))

  return {
    version: 1,
    boards: kept,
    updatedAt: Math.max(stored.updatedAt, incoming.updatedAt, 0),
  }
}

/**
 * Strip share links from entries that have been deleted, reporting the ids so
 * their records can be dropped too.
 *
 * A share on a tombstoned board or page is already dead — `resolveShare` will
 * not follow it — so this is housekeeping rather than enforcement. It lives on
 * the write path because that is the one place a single writer holds the whole
 * document; doing it from the browser at delete time would race the save that
 * carries the tombstone.
 */
export function pruneShares(doc: WorkspaceDoc) {
  const orphans: string[] = []

  const boards = doc.boards.map((board) => {
    const boardGone = Boolean(board.deletedAt)
    if (boardGone && board.shareId) orphans.push(board.shareId)

    const pages = board.pages.map((page) => {
      if (!page.shareId || !(boardGone || page.deletedAt)) return page
      orphans.push(page.shareId)
      return { ...page, shareId: undefined }
    })

    if (!boardGone || !board.shareId) return { ...board, pages }
    return { ...board, shareId: undefined, pages }
  })

  return { doc: { ...doc, boards }, orphans }
}

export function liveBoards(doc: WorkspaceDoc) {
  return doc.boards.filter((board) => !board.deletedAt)
}

export function livePages(board: Board | undefined) {
  return board ? board.pages.filter((page) => !page.deletedAt) : []
}

export function findBoard(doc: WorkspaceDoc, boardId: string | undefined) {
  if (!boardId) return undefined
  return doc.boards.find((board) => board.id === boardId && !board.deletedAt)
}
