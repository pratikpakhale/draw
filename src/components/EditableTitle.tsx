'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * Renders as text until asked to edit, then swaps in an input sized like the
 * text it replaced. Committing on blur as well as Enter means a click elsewhere
 * keeps the rename rather than discarding it — losing a title you just typed
 * because you clicked away is never what was meant.
 */
export function EditableTitle({
  value,
  editing,
  onCommit,
  onCancel,
  className = '',
}: {
  value: string
  editing: boolean
  onCommit: (next: string) => void
  onCancel: () => void
  className?: string
}) {
  const [draft, setDraft] = useState(value)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!editing) return
    setDraft(value)
    // Focus after the swap so the caret lands in the field, not on the row.
    const frame = requestAnimationFrame(() => {
      input.current?.focus()
      input.current?.select()
    })
    return () => cancelAnimationFrame(frame)
  }, [editing, value])

  if (!editing) return <span className={className}>{value}</span>

  const commit = () => {
    const next = draft.trim()
    if (next && next !== value) onCommit(next)
    else onCancel()
  }

  return (
    <input
      ref={input}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          commit()
        }
        if (event.key === 'Escape') {
          event.preventDefault()
          onCancel()
        }
      }}
      className={`w-full min-w-0 rounded-md bg-paper px-1 outline-none ring-1 ring-accent ${className}`}
    />
  )
}
