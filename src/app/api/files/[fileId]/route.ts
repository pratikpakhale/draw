import type { NextRequest } from 'next/server'
import { get } from '@vercel/blob'
import { isSafeId } from '@/lib/ids'
import {
  sessionUserId,
  storeConfigured,
  notConfigured,
  unauthorized,
} from '@/lib/session'
import { assetPath } from '@/lib/store-paths'

type Params = { params: Promise<{ fileId: string }> }

/**
 * Streams one image out of the private store. Excalidraw's file ids are content
 * hashes, so a given id always names the same bytes — hence the immutable cache
 * header, and hence the default (cached) read rather than a consistent one.
 */
export async function GET(_request: NextRequest, { params }: Params) {
  const userId = await sessionUserId()
  if (!userId) return unauthorized()
  if (!storeConfigured()) return notConfigured()

  const { fileId } = await params
  if (!isSafeId(fileId)) {
    return new Response('Bad file id.', { status: 400 })
  }

  const result = await get(assetPath(userId, fileId), { access: 'private' })
  if (!result || result.statusCode !== 200) {
    return new Response('Not found.', { status: 404 })
  }

  return new Response(result.stream, {
    headers: {
      'Content-Type': result.blob.contentType || 'application/octet-stream',
      'Cache-Control': 'private, max-age=31536000, immutable',
    },
  })
}
