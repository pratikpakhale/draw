'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy, ExternalLink, Link2, Loader2 } from 'lucide-react'
import { useWorkspace, type ShareTarget } from '@/store/workspace'

/**
 * One link per board or page, created on demand. There is no state to keep here
 * beyond the request in flight — whether something is shared lives in the
 * workspace document, so the dialog reflects it rather than remembering it.
 */
export function ShareDialog({
  open,
  target,
  title,
  shareId,
  onClose,
}: {
  open: boolean
  target: ShareTarget | null
  title: string
  shareId: string | undefined
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const share = useWorkspace((state) => state.share)
  const revoke = useWorkspace((state) => state.revoke)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  // The absolute link can only be known in the browser, and reading it during
  // render would not match what the server sent.
  const [origin, setOrigin] = useState('')

  useEffect(() => setOrigin(window.location.origin), [])

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) element.showModal()
    if (!open && element.open) element.close()
    if (open) {
      setError(null)
      setCopied(false)
    }
  }, [open])

  const url = shareId ? `${origin}/s/${shareId}` : ''
  const kind = target?.pageId ? 'page' : 'board'

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      setError('Could not copy — select the link and copy it manually.')
    }
  }

  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === dialog.current) onClose()
      }}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-card border border-line bg-surface p-6 text-ink backdrop:bg-black/40"
    >
      <h2 className="text-base font-semibold tracking-tight">
        Share “{title}”
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        {shareId
          ? `Anyone with this link can view the ${kind}. They cannot edit it, and it stays in sync with your changes.`
          : `Publish a read-only link to this ${kind}. Nothing else in your workspace becomes visible.`}
      </p>

      {shareId ? (
        <div className="mt-5 flex items-center gap-2 rounded-lg border border-line bg-raised p-1.5 pl-3">
          <input
            readOnly
            value={url}
            aria-label="Share link"
            onFocus={(event) => event.currentTarget.select()}
            className="min-w-0 flex-1 truncate bg-transparent font-mono text-xs text-muted outline-none"
          />
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            title="Open in a new tab"
            aria-label="Open in a new tab"
            className="rounded-md p-1.5 text-muted transition-colors hover:bg-line hover:text-ink"
          >
            <ExternalLink className="size-4" aria-hidden />
          </a>
          <button
            type="button"
            onClick={copy}
            className="flex items-center gap-1.5 rounded-md bg-accent px-2.5 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
          >
            {copied ? (
              <Check className="size-3.5" aria-hidden />
            ) : (
              <Copy className="size-3.5" aria-hidden />
            )}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      ) : null}

      <div className="mt-6 flex items-center justify-end gap-2">
        {shareId ? (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(async () => {
                if (target) await revoke(target, shareId)
              })
            }
            className="mr-auto rounded-lg px-3 py-1.5 text-sm font-medium text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
          >
            Stop sharing
          </button>
        ) : null}

        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-line px-3.5 py-1.5 text-sm font-medium transition-colors hover:bg-raised"
        >
          {shareId ? 'Done' : 'Cancel'}
        </button>

        {shareId ? null : (
          <button
            type="button"
            disabled={busy || !target}
            onClick={() =>
              run(async () => {
                if (target) await share(target)
              })
            }
            className="flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Link2 className="size-4" aria-hidden />
            )}
            Create link
          </button>
        )}
      </div>
    </dialog>
  )
}
