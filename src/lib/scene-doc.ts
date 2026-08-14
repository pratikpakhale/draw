import type { SceneAppState, SceneDoc, SearchDoc } from './types'

export const EMPTY_SCENE: SceneDoc = {
  version: 1,
  elements: [],
  appState: {},
  fileIds: [],
  updatedAt: 0,
}

export const EMPTY_SEARCH: SearchDoc = { version: 1, entries: {} }

/**
 * Excalidraw's `AppState` is mostly transient UI — open dialogs, the hovered
 * element, the current tool. Only these fields describe the page rather than
 * the moment, so only these are persisted.
 */
function normalizeAppState(input: unknown): SceneAppState {
  if (!input || typeof input !== 'object') return {}
  const raw = input as Record<string, unknown>
  const state: SceneAppState = {}

  if (typeof raw.viewBackgroundColor === 'string') {
    state.viewBackgroundColor = raw.viewBackgroundColor
  }
  if (typeof raw.gridSize === 'number' || raw.gridSize === null) {
    state.gridSize = raw.gridSize as number | null
  }
  if (typeof raw.gridModeEnabled === 'boolean') {
    state.gridModeEnabled = raw.gridModeEnabled
  }
  if (typeof raw.scrollX === 'number') state.scrollX = raw.scrollX
  if (typeof raw.scrollY === 'number') state.scrollY = raw.scrollY

  const zoom = raw.zoom as { value?: unknown } | undefined
  if (zoom && typeof zoom.value === 'number') {
    state.zoom = { value: zoom.value }
  }

  return state
}

export function normalizeScene(input: unknown): SceneDoc {
  if (!input || typeof input !== 'object') return EMPTY_SCENE
  const raw = input as Record<string, unknown>
  return {
    version: 1,
    elements: Array.isArray(raw.elements) ? raw.elements : [],
    appState: normalizeAppState(raw.appState),
    fileIds: Array.isArray(raw.fileIds)
      ? raw.fileIds.filter((id): id is string => typeof id === 'string')
      : [],
    updatedAt:
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : 0,
  }
}

export function normalizeSearch(input: unknown): SearchDoc {
  if (!input || typeof input !== 'object') return EMPTY_SEARCH
  const raw = input as Record<string, unknown>
  const source =
    raw.entries && typeof raw.entries === 'object'
      ? (raw.entries as Record<string, unknown>)
      : {}

  const entries: SearchDoc['entries'] = {}
  for (const [pageId, value] of Object.entries(source)) {
    if (!value || typeof value !== 'object') continue
    const entry = value as Record<string, unknown>
    if (typeof entry.boardId !== 'string' || typeof entry.text !== 'string') {
      continue
    }
    entries[pageId] = {
      boardId: entry.boardId,
      text: entry.text,
      updatedAt: typeof entry.updatedAt === 'number' ? entry.updatedAt : 0,
    }
  }

  return { version: 1, entries }
}
