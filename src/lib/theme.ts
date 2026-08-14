'use client'

import { create } from 'zustand'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'draw-theme'

/**
 * The inline script in the root layout has already resolved the theme onto
 * <html> by the time this runs, so the store reads the DOM rather than deciding
 * again — two independent answers to the same question is how a flash happens.
 */
function currentTheme(): Theme {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

type ThemeStore = {
  theme: Theme
  setTheme: (theme: Theme) => void
  toggle: () => void
}

export const useTheme = create<ThemeStore>((set, get) => ({
  theme: currentTheme(),
  setTheme: (theme) => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(STORAGE_KEY, theme)
    } catch {
      // Private browsing denies storage; the theme still applies for this tab.
    }
    set({ theme })
  },
  toggle: () => get().setTheme(get().theme === 'dark' ? 'light' : 'dark'),
}))
