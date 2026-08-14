import type { NextRequest } from 'next/server'
import { get } from '@vercel/blob'
import { readJson } from '@/lib/blob-json'
import { isSafeId } from '@/lib/ids'
import { normalizeScene } from '@/lib/scene-doc'
import { resolveShare } from '@/lib/share'
import { storeConfigured, notConfigured } from '@/lib/session'
import { assetPath, scenePath } from '@/lib/store-paths'
import type { SceneDoc } from '@/lib/types'

type Params = {
  params: Promise<{ shareId: string; pageId: string; fileId: string }>
}

/**
 * Public. The image must be one this page actually draws — otherwise a share
 * would double as a read handle on every image in the owner's account for
 * anyone who could name one.
 */
export async function GET(_request: NextRequest, { params }: Params) {
  if (!storeConfigured()) return notConfigured()

  const { shareId, pageId, fileId } = await params
  if (!isSafeId(shareId) || !isSafeId(pageId) || !isSafeId(fileId)) {
    return new Response('Not found.', { status: 404 })
  }

  const resolved = await resolveShare(shareId)
  if (!resolved || !resolved.pages.some((page) => page.id === pageId)) {
    return new Response('Not found.', { status: 404 })
  }

  const ownerId = resolved.share.ownerId
  const { value } = await readJson<SceneDoc>(scenePath(ownerId, pageId))
  if (!value || !normalizeScene(value).fileIds.includes(fileId)) {
    return new Response('Not found.', { status: 404 })
  }

  const result = await get(assetPath(ownerId, fileId), { access: 'private' })
  if (!result || result.statusCode !== 200) {
    return new Response('Not found.', { status: 404 })
  }

  return new Response(result.stream, {
    headers: {
      'Content-Type': result.blob.contentType || 'application/octet-stream',
      // Private: the bytes may be cached by the reader who was given the link,
      // but never by a shared cache that would outlive a revoke.
      'Cache-Control': 'private, max-age=3600',
    },
  })
}
