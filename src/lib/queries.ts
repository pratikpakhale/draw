'use client'

import type { BinaryFileData } from '@excalidraw/excalidraw/types'
import { normalizeScene, normalizeSearch } from './scene-doc'
import { fetchFiles, fetchScene, filesFromUrls } from './scene-client'
import type { SearchDoc, SceneDoc } from './types'

/** A page, ready to hand to Excalidraw: the drawing plus its decoded images. */
export type LoadedScene = { scene: SceneDoc; files: BinaryFileData[] }

export const sceneKey = (pageId: string) => ['scene', pageId] as const
export const searchKey = ['search'] as const
export const sharedSceneKey = (shareId: string, pageId: string) =>
  ['share', shareId, 'scene', pageId] as const

export function sceneQuery(pageId: string) {
  return {
    queryKey: sceneKey(pageId),
    queryFn: async (): Promise<LoadedScene> => {
      const scene = await fetchScene(pageId)
      return { scene, files: await fetchFiles(scene.fileIds) }
    },
  }
}

export function searchQuery() {
  return {
    queryKey: searchKey,
    queryFn: async (): Promise<SearchDoc> => {
      const response = await fetch('/api/search')
      if (!response.ok) throw new Error('Could not load the search index.')
      return normalizeSearch(await response.json())
    },
    // The index is written on a lazy timer, so a short staleness window keeps
    // a long-open tab from searching against yesterday's text.
    staleTime: 30_000,
  }
}

export function sharedSceneQuery(shareId: string, pageId: string) {
  return {
    queryKey: sharedSceneKey(shareId, pageId),
    queryFn: async (): Promise<LoadedScene> => {
      const response = await fetch(`/api/share/${shareId}/pages/${pageId}`)
      if (!response.ok) throw new Error('Could not load this page.')
      const scene = normalizeScene(await response.json())
      const files = await filesFromUrls(
        scene.fileIds.map((fileId) => ({
          fileId,
          url: `/api/share/${shareId}/pages/${pageId}/files/${fileId}`,
        })),
      )
      return { scene, files }
    },
  }
}
