import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/brand'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Everything behind these needs a session, so a crawler would only ever
      // reach a sign-in redirect. Keeping them out of the index avoids the app
      // being listed as a page that cannot be read. `/s/` is different: it can
      // be read, but a shared link is unlisted — whoever was given it decides
      // who else sees it.
      disallow: ['/app', '/api/', '/s/', '/sign-in', '/sign-up'],
    },
    ...(SITE_URL ? { sitemap: `${SITE_URL}/sitemap.xml`, host: SITE_URL } : {}),
  }
}
