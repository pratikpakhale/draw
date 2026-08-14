// The shapes that cross the network. Everything the app owns is camelCase and
// timestamps are epoch milliseconds, because every merge in the app compares
// them numerically.

/** A single canvas. Pages are ordered by their position in `Board.pages`. */
export type Page = {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  /** Set instead of removing the entry — see `mergeWorkspaces`. */
  deletedAt?: number
  /** Present while this page is reachable at `/s/<shareId>` by anyone. */
  shareId?: string
}

/** A named collection of pages. Boards are ordered by position in the doc. */
export type Board = {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  deletedAt?: number
  /** Present while the whole board is reachable at `/s/<shareId>`. */
  shareId?: string
  pages: Page[]
}

/**
 * The index of everything the account owns. One blob, rewritten whole on every
 * structural change, guarded by an ETag. It holds no drawing data — scenes live
 * one blob per page so a stroke never rewrites the index.
 */
export type WorkspaceDoc = {
  version: 1
  boards: Board[]
  updatedAt: number
}

/**
 * The slice of Excalidraw's `AppState` worth surviving a reload. The rest is
 * either UI chrome (open dialogs, hovered element) or derived on mount.
 */
export type SceneAppState = {
  viewBackgroundColor?: string
  gridSize?: number | null
  gridModeEnabled?: boolean
  scrollX?: number
  scrollY?: number
  zoom?: { value: number }
}

/** One page's canvas. `fileIds` reference blobs, never inline image bytes. */
export type SceneDoc = {
  version: 1
  elements: unknown[]
  appState: SceneAppState
  fileIds: string[]
  updatedAt: number
}

export type SearchEntry = {
  boardId: string
  text: string
  updatedAt: number
}

/**
 * Every page's extracted text in one document, small enough for the browser to
 * hold and filter. Written on a far longer debounce than scenes, because text
 * changes rarely compared to strokes.
 */
export type SearchDoc = {
  version: 1
  entries: Record<string, SearchEntry>
}

export type ShareKind = 'board' | 'page'

/**
 * The public half of a share, stored under an unguessable id outside any
 * account's folder — a reader has no session, so the id is the only thing that
 * can point back at whose drawing this is.
 */
export type ShareDoc = {
  version: 1
  id: string
  kind: ShareKind
  ownerId: string
  boardId: string
  /** Only set for a page share. */
  pageId?: string
  createdAt: number
}

/** What a reader is told about a share: enough to render it, and nothing else. */
export type ShareManifest = {
  title: string
  pages: { id: string; title: string }[]
}
