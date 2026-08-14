import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { QueryProvider } from '@/components/QueryProvider'
import { SharedBoard } from '@/components/SharedBoard'
import { BRAND } from '@/lib/brand'
import { isSafeId } from '@/lib/ids'
import { storeConfigured } from '@/lib/session'
import { manifestOf, resolveShare } from '@/lib/share'

type Props = { params: Promise<{ shareId: string }> }

async function manifest(shareId: string) {
  if (!storeConfigured() || !isSafeId(shareId)) return null
  const resolved = await resolveShare(shareId)
  return resolved ? manifestOf(resolved) : null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shareId } = await params
  const found = await manifest(shareId)
  if (!found) return { title: 'Link not found' }

  return {
    title: found.title,
    description: `A drawing shared from ${BRAND}.`,
    // A share link is unlisted, not public: whoever was given it decides who
    // else sees it, and a search engine is not on that list.
    robots: { index: false, follow: false },
  }
}

/**
 * The reader's whole view of the app. Resolution happens here rather than in
 * the browser so a revoked or mistyped link is a real 404 — nothing renders
 * and then retracts.
 */
export default async function SharedPage({ params }: Props) {
  const { shareId } = await params
  const found = await manifest(shareId)
  if (!found) notFound()

  return (
    <QueryProvider>
      <SharedBoard shareId={shareId} manifest={found} />
    </QueryProvider>
  )
}
