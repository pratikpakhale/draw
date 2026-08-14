'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { PanelLeftOpen } from 'lucide-react'
import { useSidebar } from '@/store/sidebar'
import { useWorkspace } from '@/store/workspace'
import { SearchDialog } from './SearchDialog'
import { Sidebar } from './Sidebar'

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const status = useWorkspace((state) => state.status)
  const error = useWorkspace((state) => state.error)
  const hydrate = useWorkspace((state) => state.hydrate)
  const collapsed = useSidebar((state) => state.collapsed)
  const toggleSidebar = useSidebar((state) => state.toggle)

  const [searchOpen, setSearchOpen] = useState(false)

  useEffect(() => {
    void hydrate()
  }, [hydrate])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return
      const key = event.key.toLowerCase()

      if (key === 'k') {
        event.preventDefault()
        setSearchOpen((open) => !open)
      }
      // ⌘B is what every editor uses for this, and Excalidraw leaves it free.
      if (key === 'b') {
        event.preventDefault()
        toggleSidebar()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggleSidebar])

  if (status === 'loading') {
    return (
      <div className="grid h-dvh place-items-center">
        <span className="font-mono text-xs tracking-wider text-muted">
          Loading boards…
        </span>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="grid h-dvh place-items-center px-6">
        <div className="max-w-sm text-center">
          <h1 className="text-base font-semibold tracking-tight">
            Could not load your boards
          </h1>
          <p className="mt-2 text-sm text-muted">{error}</p>
          <button
            type="button"
            onClick={() => void hydrate()}
            className="mt-5 rounded-lg border border-line px-3.5 py-1.5 text-sm font-medium transition-colors hover:bg-raised"
          >
            Try again
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar onOpenSearch={() => setSearchOpen(true)} />

      <main className="relative flex min-w-0 flex-1 flex-col">
        {collapsed ? (
          // Floats over the top-left of whatever is showing, so the way back is
          // in the same place on the canvas, the empty state and the tab strip.
          <button
            type="button"
            onClick={toggleSidebar}
            title="Show sidebar (⌘B)"
            aria-label="Show sidebar"
            className="absolute top-1.5 left-2 z-10 rounded-lg p-1.5 text-muted transition-colors hover:bg-raised hover:text-ink"
          >
            <PanelLeftOpen className="size-4" aria-hidden />
          </button>
        ) : null}
        {children}
      </main>
      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  )
}
