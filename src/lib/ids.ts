const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'

/**
 * Ids land in blob pathnames and in URLs, so they are restricted to characters
 * that need no escaping in either. `SAFE_ID` is the gate every id coming from a
 * request must pass — a pathname assembled from an unchecked segment is a path
 * traversal into another account's data.
 */
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/

export function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  let id = ''
  for (const byte of bytes) id += ALPHABET[byte % ALPHABET.length]
  return id
}

export function isSafeId(value: string | undefined): value is string {
  return typeof value === 'string' && SAFE_ID.test(value)
}
