import type { NextRequest } from 'next/server'
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { isSafeId } from '@/lib/ids'
import {
  sessionUserId,
  storeConfigured,
  notConfigured,
  unauthorized,
} from '@/lib/session'
import { assetPath } from '@/lib/store-paths'

/**
 * Images go from the browser straight into the store, not through this
 * function. A function request body is capped at 4.5 MB, which a pasted
 * screenshot can reach; routing the bytes around the function also keeps them
 * off the Fast Data Transfer meter. All this route does is authorize a single
 * pathname for a single upload.
 */

const ALLOWED_CONTENT_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'image/avif',
]

/** Excalidraw refuses anything larger before it ever reaches us. */
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024

export async function POST(request: NextRequest) {
  const userId = await sessionUserId()
  if (!userId) return unauthorized()
  if (!storeConfigured()) return notConfigured()

  const body = (await request.json()) as HandleUploadBody

  try {
    const result = await handleUpload({
      request,
      body,
      onBeforeGenerateToken: async (pathname) => {
        // The browser proposes a pathname; the session decides whether it is
        // one it may write. Rebuilding it from the file id is what stops a
        // crafted path from landing in another account's folder.
        const fileId = pathname.split('/').pop()
        if (!isSafeId(fileId) || pathname !== assetPath(userId, fileId)) {
          throw new Error('Refused upload path.')
        }
        return {
          allowedContentTypes: ALLOWED_CONTENT_TYPES,
          maximumSizeInBytes: MAX_UPLOAD_BYTES,
          addRandomSuffix: false,
          // Ids are content hashes, so an overwrite rewrites identical bytes.
          allowOverwrite: true,
          cacheControlMaxAge: 31536000,
        }
      },
    })

    return Response.json(result)
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Upload was refused.'
    return Response.json({ error: message }, { status: 400 })
  }
}
