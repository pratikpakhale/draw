'use client'

import { useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Canvas } from '@/components/Canvas'
import { PageTabs } from '@/components/PageTabs'
import { findBoard, livePages } from '@/lib/workspace-doc'
import { useWorkspace } from '@/store/workspace'

export default function PageCanvasPage() {
  const router = useRouter()
  const params = useParams<{ boardId: string; pageId: string }>()
  const doc = useWorkspace((state) => state.doc)

  const board = findBoard(doc, params.boardId)
  const page = livePages(board).find((entry) => entry.id === params.pageId)

  useEffect(() => {
    // A link to a deleted page (or one from another account) falls back to the
    // board, which in turn falls back to the workspace root.
    if (!page) router.replace(board ? `/app/${board.id}` : '/app')
  }, [board, page, router])

  if (!board || !page) return null

  return (
    <>
      <PageTabs board={board} activePageId={page.id} />
      <div className="min-h-0 flex-1">
        <Canvas pageId={page.id} boardId={board.id} pageTitle={page.title} />
      </div>
    </>
  )
}
