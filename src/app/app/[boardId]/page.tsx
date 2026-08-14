'use client'

import { useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { findBoard, livePages } from '@/lib/workspace-doc'
import { useWorkspace } from '@/store/workspace'

/** A board is just its pages, so opening one lands on the first of them. */
export default function BoardPage() {
  const router = useRouter()
  const params = useParams<{ boardId: string }>()
  const doc = useWorkspace((state) => state.doc)
  const createPage = useWorkspace((state) => state.createPage)

  const board = findBoard(doc, params.boardId)
  const first = livePages(board)[0]

  useEffect(() => {
    if (!board) {
      router.replace('/app')
      return
    }
    if (first) {
      router.replace(`/app/${board.id}/${first.id}`)
      return
    }
    // A board with every page deleted is a dead end; give it a fresh one.
    const page = createPage(board.id)
    if (page) router.replace(`/app/${board.id}/${page.id}`)
  }, [board, createPage, first, router])

  return null
}
