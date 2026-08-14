import type { NextRequest } from 'next/server'
import { del } from '@vercel/blob'
import { isSafeId } from '@/lib/ids'
import { updateJson } from '@/lib/blob-json'
import { readShare } from '@/lib/share'
import { sessionUserId, storeConfigured, notConfigured } from '@/lib/session'
import { sharePath, workspacePath } from '@/lib/store-paths'
import { EMPTY_WORKSPACE, normalizeWorkspace } from '@/lib/workspace-doc'
import type { WorkspaceDoc } from '@/lib/types'

type Params = { params: Promise<{ shareId: string }> }

const gone = () =>
  Response.json({ error: 'This link is no longer shared.' }, { status: 404 })

/** Revoking clears the field the resolver trusts, then drops the record. */
export async function DELETE(_request: NextRequest, { params }: Params) {
  const userId = await sessionUserId()
  if (!userId) {
    return Response.json({ error: 'Sign in required.' }, { status: 401 })
  }
  if (!storeConfigured()) return notConfigured()

  const { shareId } = await params
  if (!isSafeId(shareId)) return gone()

  const share = await readShare(shareId)
  if (!share) return Response.json({ ok: true })
  if (share.ownerId !== userId) return gone()

  await updateJson<WorkspaceDoc>(
    workspacePath(userId),
    EMPTY_WORKSPACE,
    (current) => {
      const doc = normalizeWorkspace(current)
      const now = Date.now()
      return {
        ...doc,
        updatedAt: now,
        boards: doc.boards.map((board) => {
          if (board.id !== share.boardId) return board
          const cleared =
            board.shareId === shareId
              ? { ...board, shareId: undefined, updatedAt: now }
              : board
          return {
            ...cleared,
            pages: cleared.pages.map((page) =>
              page.shareId === shareId
                ? { ...page, shareId: undefined, updatedAt: now }
                : page,
            ),
          }
        }),
      }
    },
  )

  await del(sharePath(shareId))

  return Response.json({ ok: true })
}
