import { get } from '@vercel/blob'
import { readJson } from '@/lib/blob-json'
import { normalizeScene } from '@/lib/scene-doc'
import {
  sessionUserId,
  storeConfigured,
  notConfigured,
  unauthorized,
} from '@/lib/session'
import { assetPath, scenePath, workspacePath } from '@/lib/store-paths'
import type { SceneDoc, WorkspaceDoc } from '@/lib/types'
import {
  liveBoards,
  livePages,
  normalizeWorkspace,
  EMPTY_WORKSPACE,
} from '@/lib/workspace-doc'

/**
 * The whole account in one JSON file: every board, every page's elements, and
 * every image inlined as a data URL. Images are inlined deliberately — an
 * archive that references blobs it cannot reach is not an archive.
 *
 * Assembled as a stream so a large workspace never has to sit in memory at once.
 */
export async function GET() {
  const userId = await sessionUserId()
  if (!userId) return unauthorized()
  if (!storeConfigured()) return notConfigured()

  const { value } = await readJson<WorkspaceDoc>(workspacePath(userId))
  const workspace = value ? normalizeWorkspace(value) : EMPTY_WORKSPACE

  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const write = (chunk: string) => controller.enqueue(encoder.encode(chunk))

      try {
        write(
          `{"format":"draw-export","version":1,"exportedAt":${Date.now()},"pages":[`,
        )

        let first = true
        for (const board of liveBoards(workspace)) {
          for (const page of livePages(board)) {
            const scene =
              (await readJson<SceneDoc>(scenePath(userId, page.id))).value
            const normalized = scene ? normalizeScene(scene) : null
            if (!normalized) continue

            const files: Record<string, { mimeType: string; dataURL: string }> =
              {}
            for (const fileId of normalized.fileIds) {
              const file = await readFile(userId, fileId)
              if (file) files[fileId] = file
            }

            if (!first) write(',')
            first = false
            write(
              JSON.stringify({
                boardId: board.id,
                boardTitle: board.title,
                pageId: page.id,
                pageTitle: page.title,
                updatedAt: normalized.updatedAt,
                elements: normalized.elements,
                appState: normalized.appState,
                files,
              }),
            )
          }
        }

        write(`],"workspace":${JSON.stringify(workspace)}}`)
        controller.close()
      } catch (error) {
        controller.error(error)
      }
    },
  })

  const stamp = new Date().toISOString().slice(0, 10)
  return new Response(stream, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="draw-export-${stamp}.json"`,
      'Cache-Control': 'no-store',
    },
  })
}

async function readFile(userId: string, fileId: string) {
  const result = await get(assetPath(userId, fileId), {
    access: 'private',
  }).catch(() => null)
  if (!result || result.statusCode !== 200) return null

  const bytes = new Uint8Array(await new Response(result.stream).arrayBuffer())
  const mimeType = result.blob.contentType || 'application/octet-stream'
  return {
    mimeType,
    dataURL: `data:${mimeType};base64,${Buffer.from(bytes).toString('base64')}`,
  }
}
