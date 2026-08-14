'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '@clerk/nextjs'
import { useQueryClient } from '@tanstack/react-query'
import {
  Excalidraw,
  MainMenu,
  getSceneVersion,
  getTextFromElements,
} from '@excalidraw/excalidraw'
import type {
  AppState,
  BinaryFileData,
  BinaryFiles,
  ExcalidrawInitialDataState,
} from '@excalidraw/excalidraw/types'
import type { OrderedExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import { Moon, Sun } from 'lucide-react'
import { saveScene, saveSearchText, uploadAsset } from '@/lib/scene-client'
import { sceneKey, type LoadedScene } from '@/lib/queries'
import { useTheme } from '@/lib/theme'
import type { SceneAppState, SceneDoc } from '@/lib/types'
import { useSaveStatus } from '@/store/save-status'
import '@excalidraw/excalidraw/index.css'

/** Long enough that a stroke in progress never triggers a write. */
const SAVE_DELAY = 2500
/** The search index is a convenience, not the truth, so it can lag. */
const INDEX_DELAY = 20000
/** Search entries are capped server-side; trim here so the request is not wasted. */
const MAX_INDEX_CHARS = 20000

type Snapshot = {
  elements: readonly OrderedExcalidrawElement[]
  appState: AppState
  files: BinaryFiles
}

/** What a saved scene consists of: the drawing, and where you were looking. */
type SceneKey = { version: number; view: string }

/**
 * The editor for a single page.
 *
 * Excalidraw is uncontrolled — it owns the scene once mounted — so this
 * component is mounted per page (`key={pageId}` upstream) and its whole job is
 * moving bytes: load once into `initialData`, then autosave on idle, on tab
 * hide, and on unmount.
 */
export function CanvasSurface({
  pageId,
  boardId,
  pageTitle,
  initial,
}: {
  pageId: string
  boardId: string
  pageTitle: string
  initial: LoadedScene
}) {
  const { userId } = useAuth()
  const queryClient = useQueryClient()
  const theme = useTheme((state) => state.theme)
  const toggleTheme = useTheme((state) => state.toggle)
  const report = useSaveStatus((status) => status.report)

  const latest = useRef<Snapshot | null>(null)
  const loadedVersion = useRef(
    getSceneVersion(initial.scene.elements as readonly OrderedExcalidrawElement[]),
  )
  const savedKey = useRef<SceneKey>({
    version: loadedVersion.current,
    view: viewKey(initial.scene.appState),
  })
  /** Files already in the store; anything else in a snapshot is a new paste. */
  const storedFiles = useRef(new Set(initial.scene.fileIds))
  const indexedText = useRef<string | null>(null)
  /** Excalidraw normalizes appState on load, so the first change re-seeds. */
  const seeded = useRef(false)

  const [initialData] = useState(() => ({
    elements: initial.scene.elements as ExcalidrawInitialDataState['elements'],
    appState: initial.scene.appState as Partial<AppState>,
    files: Object.fromEntries(initial.files.map((file) => [file.id, file])),
    // Only frame the drawing when there is no remembered viewport to restore.
    scrollToContent: initial.scene.appState.scrollX === undefined,
  }))

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const indexTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** Saves run one at a time; a flush must never overtake an in-flight write. */
  const queue = useRef<Promise<void>>(Promise.resolve())


  const persist = useCallback(() => {
    queue.current = queue.current.then(async () => {
      const snapshot = latest.current
      if (!snapshot) return

      const key = snapshotKey(snapshot)
      if (same(key, savedKey.current)) return

      // Saving before the session resolves would mean writing a scene whose
      // images could not be uploaded. The page stays dirty and the next save
      // picks it up.
      if (!userId) return

      report('saving')
      try {
        const elements = snapshot.elements.filter((element) => !element.isDeleted)
        const fileIds = referencedFiles(elements)

        // Images live in their own blobs, keyed by content hash, so a scene
        // save stays small no matter how much has been pasted onto the page.
        await Promise.all(
          fileIds
            .filter((fileId) => !storedFiles.current.has(fileId))
            .map(async (fileId) => {
              const file = snapshot.files[fileId] as BinaryFileData | undefined
              if (!file?.dataURL) return
              await uploadAsset(userId, file)
              storedFiles.current.add(fileId)
            }),
        )

        const saved: SceneDoc = {
          version: 1,
          elements,
          appState: pickAppState(snapshot.appState),
          fileIds,
          updatedAt: Date.now(),
        }
        await saveScene(pageId, saved)

        // Leaving the page and coming back reads the cache, so what was just
        // written has to land there too — otherwise the canvas would reopen on
        // the version before this edit.
        queryClient.setQueryData<LoadedScene>(sceneKey(pageId), {
          scene: saved,
          files: fileIds
            .map((fileId) => snapshot.files[fileId] as BinaryFileData)
            .filter(Boolean),
        })

        savedKey.current = key
        report('saved')
      } catch (error) {
        report(
          'error',
          error instanceof Error ? error.message : 'Could not save this page.',
        )
      }
    })
    return queue.current
  }, [pageId, queryClient, report, userId])

  const index = useCallback(() => {
    const snapshot = latest.current
    if (!snapshot) return

    const text = getTextFromElements(
      snapshot.elements.filter((element) => !element.isDeleted),
    ).slice(0, MAX_INDEX_CHARS)

    if (text === indexedText.current) return
    indexedText.current = text
    // A stale index costs nothing but a missed search hit, so failures are mute.
    void saveSearchText(pageId, boardId, text).catch(() => {
      indexedText.current = null
    })
  }, [boardId, pageId])

  const onChange = useCallback(
    (
      elements: readonly OrderedExcalidrawElement[],
      appState: AppState,
      files: BinaryFiles,
    ) => {
      latest.current = { elements, appState, files }
      const key = snapshotKey(latest.current)

      if (!seeded.current) {
        seeded.current = true
        // Nothing has been drawn yet — adopt Excalidraw's normalized appState as
        // the baseline so opening a page is not itself a change worth saving.
        if (key.version === loadedVersion.current) {
          savedKey.current = key
          return
        }
      }

      if (key.version === savedKey.current.version) {
        // Panning and zooming ride along with the next real edit, or with the
        // flush on hide — they are not worth a write of their own.
        return
      }

      if (saveTimer.current) clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => {
        saveTimer.current = null
        void persist()
      }, SAVE_DELAY)

      if (!indexTimer.current) {
        indexTimer.current = setTimeout(() => {
          indexTimer.current = null
          index()
        }, INDEX_DELAY)
      }
    },
    [index, persist],
  )

  useEffect(() => {
    const flush = () => {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current)
        saveTimer.current = null
      }
      if (indexTimer.current) {
        clearTimeout(indexTimer.current)
        indexTimer.current = null
      }
      index()
      void persist()
    }

    // `visibilitychange` is the last event a closing tab reliably gets, and it
    // also covers switching apps mid-drawing.
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      flush()
    }
  }, [index, persist])

  return (
    <div className="canvas-host">
      <Excalidraw
        initialData={initialData}
        onChange={onChange}
        theme={theme}
        name={pageTitle}
        autoFocus
        UIOptions={{
          canvasActions: {
            // Scenes live in the account, not in files on disk.
            loadScene: false,
            saveToActiveFile: false,
            // The app owns the theme; two toggles would disagree.
            toggleTheme: false,
          },
        }}
      >
        <MainMenu>
          <MainMenu.DefaultItems.SaveAsImage />
          <MainMenu.DefaultItems.Export />
          <MainMenu.DefaultItems.SearchMenu />
          <MainMenu.Separator />
          <MainMenu.DefaultItems.ChangeCanvasBackground />
          <MainMenu.Item
            icon={
              theme === 'dark' ? (
                <Sun className="size-4" aria-hidden />
              ) : (
                <Moon className="size-4" aria-hidden />
              )
            }
            onSelect={toggleTheme}
          >
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </MainMenu.Item>
          <MainMenu.Separator />
          <MainMenu.DefaultItems.ClearCanvas />
          <MainMenu.DefaultItems.Help />
        </MainMenu>
      </Excalidraw>
    </div>
  )
}

function snapshotKey(snapshot: Snapshot): SceneKey {
  return {
    version: getSceneVersion(snapshot.elements),
    view: viewKey(snapshot.appState),
  }
}

function same(a: SceneKey, b: SceneKey) {
  return a.version === b.version && a.view === b.view
}

/**
 * Everything about the view that is worth persisting, as one comparable string.
 * Scroll is rounded because a half-pixel of drift is not a change.
 */
function viewKey(appState: Partial<AppState> | SceneAppState) {
  const state = appState as Partial<AppState>
  return [
    Math.round(state.scrollX ?? 0),
    Math.round(state.scrollY ?? 0),
    state.zoom?.value ?? 1,
    state.viewBackgroundColor ?? '',
    state.gridModeEnabled ?? false,
    state.gridSize ?? '',
  ].join('|')
}

function pickAppState(appState: AppState): SceneAppState {
  return {
    viewBackgroundColor: appState.viewBackgroundColor,
    gridSize: appState.gridSize,
    gridModeEnabled: appState.gridModeEnabled,
    scrollX: appState.scrollX,
    scrollY: appState.scrollY,
    zoom: { value: appState.zoom.value },
  }
}

function referencedFiles(elements: readonly OrderedExcalidrawElement[]) {
  const ids = new Set<string>()
  for (const element of elements) {
    const fileId = (element as { fileId?: string | null }).fileId
    if (fileId) ids.add(fileId)
  }
  return [...ids]
}
