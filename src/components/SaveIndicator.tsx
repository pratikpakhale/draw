'use client'

import { useSaveStatus } from '@/store/save-status'

const LABEL = {
  idle: '',
  saving: 'Saving…',
  saved: 'Saved',
  error: 'Not saved',
} as const

/**
 * Autosave is invisible when it works, which is exactly when a silent failure
 * is most expensive. This is the only place the app admits it lost a write.
 */
export function SaveIndicator() {
  const saveState = useSaveStatus((status) => status.state)
  const error = useSaveStatus((status) => status.error)

  if (saveState === 'idle') return null

  const failed = saveState === 'error'

  return (
    <span
      title={failed ? (error ?? undefined) : undefined}
      aria-live="polite"
      className={`truncate font-mono text-[11px] ${
        failed ? 'text-danger' : 'text-muted'
      }`}
    >
      {LABEL[saveState]}
    </span>
  )
}
