import 'server-only'
import { readJson } from './blob-json'
import { sharePath, workspacePath } from './store-paths'
import { normalizeWorkspace, livePages } from './workspace-doc'
import type { Board, Page, ShareDoc, ShareManifest } from './types'

/**
 * Resolving a share is deliberately a two-step check.
 *
 * The share blob says who owns the drawing; the owner's workspace says whether
 * it is still shared. Both must agree, so revoking is not a race against a
 * stale blob — clearing `shareId` on the board or page is enough to close the
 * door even if the share record outlives it.
 */

export type ResolvedShare = {
  share: ShareDoc
  board: Board
  pages: Page[]
}

function normalizeShare(input: unknown): ShareDoc | null {
  if (!input || typeof input !== 'object') return null
  const raw = input as Record<string, unknown>
  if (raw.kind !== 'board' && raw.kind !== 'page') return null
  if (typeof raw.id !== 'string' || typeof raw.ownerId !== 'string') return null
  if (typeof raw.boardId !== 'string') return null

  return {
    version: 1,
    id: raw.id,
    kind: raw.kind,
    ownerId: raw.ownerId,
    boardId: raw.boardId,
    ...(typeof raw.pageId === 'string' ? { pageId: raw.pageId } : {}),
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : 0,
  }
}

export async function readShare(shareId: string) {
  const { value } = await readJson<unknown>(sharePath(shareId))
  return normalizeShare(value)
}

/** The share, plus the live board and the pages it actually grants. */
export async function resolveShare(
  shareId: string,
): Promise<ResolvedShare | null> {
  const share = await readShare(shareId)
  if (!share) return null

  const { value } = await readJson<unknown>(workspacePath(share.ownerId))
  const doc = normalizeWorkspace(value)
  const board = doc.boards.find(
    (entry) => entry.id === share.boardId && !entry.deletedAt,
  )
  if (!board) return null

  if (share.kind === 'board') {
    if (board.shareId !== share.id) return null
    const pages = livePages(board)
    return pages.length ? { share, board, pages } : null
  }

  const page = livePages(board).find((entry) => entry.id === share.pageId)
  if (!page || page.shareId !== share.id) return null
  return { share, board, pages: [page] }
}

export function manifestOf({ share, board, pages }: ResolvedShare) {
  const manifest: ShareManifest = {
    title: share.kind === 'board' ? board.title : pages[0].title,
    pages: pages.map(({ id, title }) => ({ id, title })),
  }
  return manifest
}
