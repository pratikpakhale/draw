import type { NextRequest } from 'next/server'
import { del } from '@vercel/blob'
import { readJson, writeJson, updateJson } from '@/lib/blob-json'
import { isSafeId } from '@/lib/ids'
import {
  sessionUserId,
  storeConfigured,
  notConfigured,
  unauthorized,
} from '@/lib/session'
import { scenePath, searchPath } from '@/lib/store-paths'
import type { SceneDoc, SearchDoc } from '@/lib/types'
import { EMPTY_SEARCH, normalizeScene, EMPTY_SCENE } from '@/lib/scene-doc'

/** Vercel caps a function request body at 4.5 MB; stay clear of the edge. */
const MAX_BODY_BYTES = 4 * 1024 * 1024

type Params = { params: Promise<{ pageId: string }> }

export async function GET(_request: NextRequest, { params }: Params) {
  const userId = await sessionUserId()
  if (!userId) return unauthorized()
  if (!storeConfigured()) return notConfigured()

  const { pageId } = await params
  if (!isSafeId(pageId)) {
    return Response.json({ error: 'Bad page id.' }, { status: 400 })
  }

  const { value } = await readJson<SceneDoc>(scenePath(userId, pageId))
  // A page that has never been drawn on has no blob. That is not an error —
  // the editor opens on an empty canvas and the first save creates it.
  return Response.json(value ? normalizeScene(value) : EMPTY_SCENE)
}

export async function PUT(request: NextRequest, { params }: Params) {
  const userId = await sessionUserId()
  if (!userId) return unauthorized()
  if (!storeConfigured()) return notConfigured()

  const { pageId } = await params
  if (!isSafeId(pageId)) {
    return Response.json({ error: 'Bad page id.' }, { status: 400 })
  }

  const body = await request.text()
  if (body.length > MAX_BODY_BYTES) {
    return Response.json(
      { error: 'This page has grown past 4 MB. Split it across pages.' },
      { status: 413 },
    )
  }

  let scene: SceneDoc
  try {
    scene = normalizeScene(JSON.parse(body))
  } catch {
    return Response.json({ error: 'Malformed scene.' }, { status: 400 })
  }

  // No ETag here, unlike the workspace index. A scene has exactly one writer —
  // the editor that currently has the page open — and its in-memory copy is
  // always the newest, so a conditional write would only ever reject itself.
  await writeJson(scenePath(userId, pageId), {
    ...scene,
    updatedAt: Date.now(),
  })

  return Response.json({ ok: true })
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const userId = await sessionUserId()
  if (!userId) return unauthorized()
  if (!storeConfigured()) return notConfigured()

  const { pageId } = await params
  if (!isSafeId(pageId)) {
    return Response.json({ error: 'Bad page id.' }, { status: 400 })
  }

  await del(scenePath(userId, pageId)).catch(() => {})
  await updateJson<SearchDoc>(searchPath(userId), EMPTY_SEARCH, (doc) => {
    if (!doc.entries[pageId]) return doc
    const entries = { ...doc.entries }
    delete entries[pageId]
    return { ...doc, entries }
  }).catch(() => {})

  return Response.json({ ok: true })
}
