import type { MetadataRoute } from 'next'
import { BRAND, DESCRIPTION, TAGLINE } from '@/lib/brand'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND} — ${TAGLINE}`,
    short_name: BRAND,
    description: DESCRIPTION,
    start_url: '/app',
    display: 'standalone',
    background_color: '#fbfbfa',
    theme_color: '#fbfbfa',
    categories: ['productivity', 'graphics'],
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
  }
}
