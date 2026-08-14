import { ImageResponse } from 'next/og'
import { BRAND, TAGLINE } from '@/lib/brand'

export const alt = `${BRAND} — ${TAGLINE}`
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 80,
          background: '#fbfbfa',
          // The dotted ground of an infinite canvas, drawn rather than described.
          backgroundImage: 'radial-gradient(#dedbd5 1.5px, transparent 1.5px)',
          backgroundSize: '32px 32px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 16,
              background: '#6650d8',
            }}
          />
          <div
            style={{
              fontSize: 40,
              fontWeight: 600,
              color: '#1c1b1a',
              letterSpacing: -1,
            }}
          >
            {BRAND}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div
            style={{
              fontSize: 82,
              fontWeight: 600,
              color: '#1c1b1a',
              letterSpacing: -3,
              lineHeight: 1.05,
              maxWidth: 900,
            }}
          >
            {TAGLINE}
          </div>
          <div style={{ fontSize: 32, color: '#6f6b66', maxWidth: 820 }}>
            Boards, pages, and every word you have sketched — searchable and
            yours to export.
          </div>
        </div>
      </div>
    ),
    size,
  )
}
