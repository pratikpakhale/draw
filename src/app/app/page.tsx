'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { liveBoards, livePages } from '@/lib/workspace-doc'
import { useWorkspace } from '@/store/workspace'

/**
 * The workspace root has nothing of its own to show — it either forwards to
 * where you were heading or offers the one action available on an empty account.
 */
export default function AppIndexPage() {
  const router = useRouter()
  const doc = useWorkspace((state) => state.doc)
  const createBoard = useWorkspace((state) => state.createBoard)

  const boards = liveBoards(doc)
  const first = boards[0]

  useEffect(() => {
    if (!first) return
    const page = livePages(first)[0]
    router.replace(`/app/${first.id}${page ? `/${page.id}` : ''}`)
  }, [first, router])

  if (first) return null

  return (
    <div className="grid h-full place-items-center px-6">
      <div className="max-w-sm text-center">
        <h1 className="text-lg font-semibold tracking-tight">
          Nothing here yet
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted text-balance">
          A board holds as many pages as you like. Make the first one and start
          drawing — everything saves itself.
        </p>
        <button
          type="button"
          onClick={() => {
            const board = createBoard()
            router.push(`/app/${board.id}/${board.pages[0].id}`)
          }}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          <Plus className="size-4" aria-hidden />
          New board
        </button>
      </div>
    </div>
  )
}
