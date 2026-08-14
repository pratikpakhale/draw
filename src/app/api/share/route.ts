import type { NextRequest } from 'next/server'
import { isSafeId, newId } from '@/lib/ids'
import { updateJson, writeJson } from '@/lib/blob-json'
import {
  sessionUserId,
  storeConfigured,
  notConfigured,
  unauthorized,
} from '@/lib/session'
import { sharePath, workspacePath } from '@/lib/store-paths'
import { EMPTY_WORKSPACE, normalizeWorkspace } from '@/lib/workspace-doc'
import type { ShareDoc, WorkspaceDoc } from '@/lib/types'

/**
 * Publishes a board or a page. The id is generated here rather than accepted
 * from the browser: a caller that chose its own id could claim one already in
 * use and point an existing link at its own drawing.
 *
 * The `shareId` is written into the workspace document in the same request,
 * because that field — not this record — is what `resolveShare` trusts.
 */
export async function POST(request: NextRequest) {
  const userId = await sessionUserId()
  if (!userId) return unauthorized()
  if (!storeConfigured()) return notConfigured()

  const body = (await request.json()) as {
    kind?: unknown
    boardId?: unknown
    pageId?: unknown
  }

  const kind = body.kind === 'board' || body.kind === 'page' ? body.kind : null
  const boardId = typeof body.boardId === 'string' ? body.boardId : undefined
  const pageId = typeof body.pageId === 'string' ? body.pageId : undefined

  if (!kind || !isSafeId(boardId)) {
    return Response.json({ error: 'Nothing to share.' }, { status: 400 })
  }
  if (kind === 'page' && !isSafeId(pageId)) {
    return Response.json({ error: 'Nothing to share.' }, { status: 400 })
  }

  const shareId = newId()
  let missing = false

  await updateJson<WorkspaceDoc>(
    workspacePath(userId),
    EMPTY_WORKSPACE,
    (current) => {
      const workspace = normalizeWorkspace(current)
      const board = workspace.boards.find(
        (entry) => entry.id === boardId && !entry.deletedAt,
      )
      const page = board?.pages.find(
        (entry) => entry.id === pageId && !entry.deletedAt,
      )

      if (!board || (kind === 'page' && !page)) {
        missing = true
        return workspace
      }

      const now = Date.now()
      return {
        ...workspace,
        updatedAt: now,
        boards: workspace.boards.map((entry) =>
          entry.id !== board.id
            ? entry
            : kind === 'board'
              ? { ...entry, shareId, updatedAt: now }
              : {
                  ...entry,
                  pages: entry.pages.map((candidate) =>
                    candidate.id === pageId
                      ? { ...candidate, shareId, updatedAt: now }
                      : candidate,
                  ),
                },
        ),
      }
    },
  )

  if (missing) {
    return Response.json({ error: 'Nothing to share.' }, { status: 404 })
  }

  const share: ShareDoc = {
    version: 1,
    id: shareId,
    kind,
    ownerId: userId,
    boardId,
    ...(kind === 'page' ? { pageId } : {}),
    createdAt: Date.now(),
  }
  await writeJson(sharePath(shareId), share)

  return Response.json({ shareId })
}
