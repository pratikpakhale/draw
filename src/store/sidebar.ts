'use client'

import { create } from 'zustand'

const STORAGE_KEY = 'draw-sidebar-collapsed'

function stored() {
  if (typeof localStorage === 'undefined') return false
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

type SidebarStore = {
  collapsed: boolean
  toggle: () => void
}

/**
 * Whether the board list is out of the way. The canvas is the point of the
 * app, so the choice is remembered — being made to re-collapse it on every
 * visit is exactly the kind of small tax that makes a tool annoying.
 */
export const useSidebar = create<SidebarStore>((set, get) => ({
  collapsed: stored(),
  toggle: () => {
    const collapsed = !get().collapsed
    try {
      localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0')
    } catch {
      // Private browsing denies storage; the choice still holds for this tab.
    }
    set({ collapsed })
  },
}))
