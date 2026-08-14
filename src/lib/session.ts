import 'server-only'
import { auth } from '@clerk/nextjs/server'

/**
 * Every route handler starts here. The returned id is the only source of the
 * blob path prefix — request bodies never get to say whose data they are.
 */
export async function sessionUserId() {
  const { userId } = await auth()
  return userId
}

export function unauthorized() {
  return Response.json({ error: 'Sign in required.' }, { status: 401 })
}

export function notConfigured() {
  return Response.json(
    { error: 'No blob store is connected. Set BLOB_READ_WRITE_TOKEN.' },
    { status: 501 },
  )
}

export const storeConfigured = () =>
  Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID)
