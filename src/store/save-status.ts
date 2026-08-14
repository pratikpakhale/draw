'use client'

import { create } from 'zustand'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

type SaveStatusStore = {
  state: SaveState
  error: string | null
  report: (state: SaveState, error?: string) => void
}

/**
 * One status line for two independent writers: the workspace index and the open
 * canvas. They save on different schedules, so neither can own the indicator —
 * but the person watching only cares whether *anything* is unsaved.
 */
export const useSaveStatus = create<SaveStatusStore>((set) => ({
  state: 'idle',
  error: null,
  report: (state, error) =>
    set((current) => {
      // An error stands until something saves successfully, so a background
      // success elsewhere cannot quietly clear a failure you need to see.
      if (current.state === 'error' && state === 'saving') return current
      return { state, error: state === 'error' ? (error ?? null) : null }
    }),
}))
