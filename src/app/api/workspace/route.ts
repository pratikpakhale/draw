import type { NextRequest } from 'next/server'
import { del } from '@vercel/blob'
import { updateJson, readJson } from '@/lib/blob-json'
import {
  sessionUserId,
  storeConfigured,
  notConfigured,
  unauthorized,
} from '@/lib/session'
import { sharePath, workspacePath } from '@/lib/store-paths'
import {
  EMPTY_WORKSPACE,
  mergeWorkspaces,
  normalizeWorkspace,
  pruneShares,
} from '@/lib/workspace-doc'
import type { WorkspaceDoc } from '@/lib/types'

const MAX_BODY_BYTES = 2 * 1024 * 1024

export async function GET() {
  const userId = await sessionUserId()
  if (!userId) return unauthorized()
  if (!storeConfigured()) return notConfigured()

  const { value } = await readJson<WorkspaceDoc>(workspacePath(userId))
  return Response.json(value ? normalizeWorkspace(value) : EMPTY_WORKSPACE)
}

/**
 * Takes the browser's whole workspace, merges it into whatever is stored, and
 * answers with the result. One endpoint moving in both directions: the reply is
 * what the client adopts, so two tabs converge instead of overwriting.
 */
export async function PUT(request: NextRequest) {
  const userId = await sessionUserId()
  if (!userId) return unauthorized()
  if (!storeConfigured()) return notConfigured()

  const body = await request.text()
  if (body.length > MAX_BODY_BYTES) {
    return Response.json({ error: 'Workspace too large.' }, { status: 413 })
  }

  let incoming: WorkspaceDoc
  try {
    incoming = normalizeWorkspace(JSON.parse(body))
  } catch {
    return Response.json({ error: 'Malformed workspace.' }, { status: 400 })
  }

  // Assigned rather than appended: the callback may run more than once if the
  // write is retried, and only the attempt that won should be acted on.
  let orphans: string[] = []

  const merged = await updateJson<WorkspaceDoc>(
    workspacePath(userId),
    EMPTY_WORKSPACE,
    (stored) => {
      const pruned = pruneShares(
        mergeWorkspaces(normalizeWorkspace(stored), incoming),
      )
      orphans = pruned.orphans
      return pruned.doc
    },
  )

  // The links stopped working the moment the tombstone landed; this just keeps
  // the store from accumulating records for drawings that no longer exist.
  await Promise.all(
    orphans.map((shareId) => del(sharePath(shareId)).catch(() => {})),
  )

  return Response.json(merged)
}
