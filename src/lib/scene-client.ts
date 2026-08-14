'use client'

import { upload } from '@vercel/blob/client'
import type { BinaryFileData } from '@excalidraw/excalidraw/types'
import { assetPath } from './store-paths'
import { normalizeScene } from './scene-doc'
import type { SceneDoc } from './types'

/** Everything the editor needs to move a page between the browser and the store. */

export async function fetchScene(pageId: string): Promise<SceneDoc> {
  const response = await fetch(`/api/pages/${pageId}`)
  if (!response.ok) throw new Error(await describe(response))
  return normalizeScene(await response.json())
}

export async function saveScene(pageId: string, scene: SceneDoc) {
  const response = await fetch(`/api/pages/${pageId}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(scene),
  })
  if (!response.ok) throw new Error(await describe(response))
}

/**
 * Pulls the images a scene references back into the shape Excalidraw wants.
 * A file that has gone missing is skipped rather than fatal — one broken image
 * should not stop the rest of the page from opening.
 */
export async function filesFromUrls(
  sources: { fileId: string; url: string }[],
) {
  const files = await Promise.all(
    sources.map(async ({ fileId, url }) => {
      try {
        const response = await fetch(url)
        if (!response.ok) return null
        const blob = await response.blob()
        // Excalidraw brands these three; the values come off the wire, so the
        // casts sit on the fields that cannot be proved rather than on the
        // whole object, which would stop checking the rest of the shape.
        return {
          id: fileId as BinaryFileData['id'],
          dataURL: (await toDataURL(blob)) as BinaryFileData['dataURL'],
          mimeType: (blob.type || 'image/png') as BinaryFileData['mimeType'],
          created: Date.now(),
        } satisfies BinaryFileData
      } catch {
        return null
      }
    }),
  )
  return files.filter((file): file is BinaryFileData => file !== null)
}

export function fetchFiles(fileIds: string[]) {
  return filesFromUrls(
    fileIds.map((fileId) => ({ fileId, url: `/api/files/${fileId}` })),
  )
}

/**
 * Sends one image straight from the browser to the store. It never passes
 * through a function, so it is not bound by the 4.5 MB request body limit.
 */
export async function uploadAsset(userId: string, file: BinaryFileData) {
  const blob = await (await fetch(file.dataURL)).blob()
  await upload(assetPath(userId, file.id), blob, {
    access: 'private',
    handleUploadUrl: '/api/upload',
    contentType: file.mimeType,
  })
}

export async function saveSearchText(
  pageId: string,
  boardId: string,
  text: string,
) {
  const response = await fetch('/api/search', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ pageId, boardId, text }),
  })
  if (!response.ok) throw new Error(await describe(response))
}


function toDataURL(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error ?? new Error('Unreadable file.'))
    reader.readAsDataURL(blob)
  })
}

async function describe(response: Response) {
  try {
    const body = await response.json()
    if (body && typeof body.error === 'string') return body.error
  } catch {
    // Fall through to the status line.
  }
  return `Request failed (${response.status}).`
}
