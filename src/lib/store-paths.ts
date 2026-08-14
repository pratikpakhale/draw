// Every blob an account owns sits under `users/{userId}/`. The prefix is built
// from the Clerk session id on the server and never from request input, so one
// account cannot name its way into another's data — see `isSafeId`.

export function workspacePath(userId: string) {
  return `users/${userId}/workspace.json`
}

export function scenePath(userId: string, pageId: string) {
  return `users/${userId}/pages/${pageId}.json`
}

export function searchPath(userId: string) {
  return `users/${userId}/search.json`
}

/**
 * Image assets. Excalidraw's file ids are content hashes, so these blobs are
 * immutable and may be cached forever. They are still namespaced per account:
 * a shared namespace would let anyone holding a hash read someone else's image.
 */
export function assetPath(userId: string, fileId: string) {
  return `users/${userId}/files/${fileId}`
}

/**
 * Shares live outside every account's folder, because a reader has no session:
 * the unguessable id in the link is the only thing that can lead back to whose
 * drawing this is, and to which board or page of it.
 */
export function sharePath(shareId: string) {
  return `shares/${shareId}.json`
}
