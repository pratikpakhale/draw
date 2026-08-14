export const BRAND = 'Draw'

export const TAGLINE = 'An infinite whiteboard that remembers'

export const DESCRIPTION =
  'A private whiteboard workspace. Organise sketches into boards and pages, ' +
  'search every word you have ever written on a canvas, and export the lot as ' +
  'open Excalidraw files whenever you want.'

export const DEFAULT_TITLE = `${BRAND} — ${TAGLINE}`

/**
 * No trailing slash, so `${SITE_URL}/path` is always well formed. Vercel sets
 * the production domain itself, so a deployment gets absolute canonical and
 * og:image URLs without anything to configure; SITE_URL overrides it once there
 * is a custom domain.
 */
const configured =
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : '')

export const SITE_URL = configured.replace(/\/+$/, '')
