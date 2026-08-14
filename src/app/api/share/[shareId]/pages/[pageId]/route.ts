import type { NextRequest } from 'next/server'
import { readJson } from '@/lib/blob-json'
import { isSafeId } from '@/lib/ids'
import { EMPTY_SCENE, normalizeScene } from '@/lib/scene-doc'
import { resolveShare } from '@/lib/share'
import { storeConfigured, notConfigured } from '@/lib/session'
import { scenePath } from '@/lib/store-paths'
import type { SceneDoc } from '@/lib/types'

type Params = { params: Promise<{ shareId: string; pageId: string }> }

/**
 * Public. A page share grants exactly one page; a board share grants the pages
 * the board holds right now. Anything else is a 404 even if the id is real —
 * the reader's link is authority over one drawing, not over an account.
 */
export async function GET(_request: NextRequest, { params }: Params) {
  if (!storeConfigured()) return notConfigured()

  const { shareId, pageId } = await params
  if (!isSafeId(shareId) || !isSafeId(pageId)) return notShared()

  const resolved = await resolveShare(shareId)
  if (!resolved) return notShared()
  if (!resolved.pages.some((page) => page.id === pageId)) return notShared()

  const { value } = await readJson<SceneDoc>(
    scenePath(resolved.share.ownerId, pageId),
  )

  return Response.json(value ? normalizeScene(value) : EMPTY_SCENE, {
    headers: { 'Cache-Control': 'no-store' },
  })
}

function notShared() {
  return Response.json(
    { error: 'This link is no longer shared.' },
    { status: 404 },
  )
}
