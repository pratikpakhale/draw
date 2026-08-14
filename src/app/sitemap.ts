import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/brand'

/**
 * Only the marketing page is public, so only the marketing page is listed. The
 * workspace is per-account and gated; advertising those URLs would be noise.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!SITE_URL) return []
  return [
    {
      url: `${SITE_URL}/`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 1,
    },
  ]
}
