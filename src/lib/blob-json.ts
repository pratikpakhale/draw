import 'server-only'
import { get, put, BlobPreconditionFailedError } from '@vercel/blob'

/**
 * Reads and writes the account's JSON documents in the private Blob store.
 *
 * Two options carry the whole correctness story:
 *
 * - `useCache: false` on reads. Overwrites take up to a minute to propagate
 *   through the CDN, so a cached read right after a save would hand the browser
 *   back the scene it just replaced.
 * - `ifMatch` on writes. Blob has no read-modify-write, so a second tab would
 *   otherwise silently overwrite the first. The ETag turns that into a failed
 *   precondition the caller can retry against fresh data.
 */

export type ReadResult<T> = { value: T | null; etag?: string }

export async function readJson<T>(pathname: string): Promise<ReadResult<T>> {
  const result = await get(pathname, { access: 'private', useCache: false })
  if (!result || result.statusCode !== 200) return { value: null }

  const body = await new Response(result.stream).text()
  try {
    return { value: JSON.parse(body) as T, etag: result.blob.etag }
  } catch {
    // A blob that is not JSON is treated as absent rather than fatal: the
    // caller writes a fresh document over it instead of failing every request.
    return { value: null }
  }
}

export async function writeJson(
  pathname: string,
  value: unknown,
  etag?: string,
) {
  await put(pathname, JSON.stringify(value), {
    access: 'private',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    ifMatch: etag,
  })
}

/**
 * Read, merge, write — retried against a fresh read whenever another writer got
 * there first. `merge` must be pure and idempotent; it runs again on each try.
 */
export async function updateJson<T>(
  pathname: string,
  empty: T,
  merge: (current: T) => T,
  attempts = 3,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const { value, etag } = await readJson<T>(pathname)
    const next = merge(value ?? empty)
    try {
      await writeJson(pathname, next, etag)
      return next
    } catch (error) {
      const contended = error instanceof BlobPreconditionFailedError
      if (!contended || attempt >= attempts) throw error
    }
  }
}
