import type { NextRequest } from 'next/server'
import { readJson, updateJson } from '@/lib/blob-json'
import { isSafeId } from '@/lib/ids'
import { EMPTY_SEARCH, normalizeSearch } from '@/lib/scene-doc'
import {
  sessionUserId,
  storeConfigured,
  notConfigured,
  unauthorized,
} from '@/lib/session'
import { searchPath } from '@/lib/store-paths'
import type { SearchDoc } from '@/lib/types'

/** Enough text to find a page by; beyond this it is a drawing, not a document. */
const MAX_TEXT = 20_000

export async function GET() {
  const userId = await sessionUserId()
  if (!userId) return unauthorized()
  if (!storeConfigured()) return notConfigured()

  const { value } = await readJson<SearchDoc>(searchPath(userId))
  return Response.json(value ? normalizeSearch(value) : EMPTY_SEARCH)
}

/**
 * Records one page's text. Called on a much longer debounce than scene saves —
 * words change far more slowly than strokes, and this document is rewritten
 * whole every time.
 */
export async function PUT(request: NextRequest) {
  const userId = await sessionUserId()
  if (!userId) return unauthorized()
  if (!storeConfigured()) return notConfigured()

  let payload: { pageId?: string; boardId?: string; text?: string }
  try {
    payload = await request.json()
  } catch {
    return Response.json({ error: 'Malformed body.' }, { status: 400 })
  }

  const { pageId, boardId } = payload
  if (!isSafeId(pageId) || !isSafeId(boardId)) {
    return Response.json({ error: 'Bad page or board id.' }, { status: 400 })
  }

  const text = (payload.text ?? '').slice(0, MAX_TEXT)
  const now = Date.now()

  await updateJson<SearchDoc>(searchPath(userId), EMPTY_SEARCH, (stored) => {
    const doc = normalizeSearch(stored)
    if (!text) {
      if (!doc.entries[pageId]) return doc
      const entries = { ...doc.entries }
      delete entries[pageId]
      return { ...doc, entries }
    }
    return {
      ...doc,
      entries: { ...doc.entries, [pageId]: { boardId, text, updatedAt: now } },
    }
  })

  return Response.json({ ok: true })
}
