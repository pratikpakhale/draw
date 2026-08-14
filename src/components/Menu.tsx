'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react'

export type MenuItem = {
  label: string
  icon?: ComponentType<{ className?: string }>
  onSelect: () => void
  danger?: boolean
  disabled?: boolean
}

/** Breathing room between the menu and the trigger, and the viewport edge. */
const GAP = 4
const MARGIN = 8

/**
 * A one-level dropdown.
 *
 * Built on the native popover, which puts the menu in the top layer. That is
 * not a detail: these triggers sit inside the page strip and the board list,
 * both of which scroll, and an absolutely positioned menu inside a scroll
 * container is clipped by it and counted into what it can scroll to. The top
 * layer escapes both.
 *
 * The cost is that position is ours to compute, since the menu no longer has
 * the trigger as its containing block. Dismissal is ours too: `manual` rather
 * than `auto` because the browser's light dismiss fires on the pointer-down
 * that precedes a click on the trigger, so clicking an open menu's own button
 * would close and immediately reopen it.
 */
export function Menu({
  trigger,
  items,
  align = 'right',
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode
  items: MenuItem[]
  align?: 'left' | 'right'
}) {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLDivElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  const place = useCallback(() => {
    const from = anchor.current?.getBoundingClientRect()
    const box = menu.current?.getBoundingClientRect()
    if (!from || !box || !menu.current) return

    const left = clamp(
      align === 'right' ? from.right - box.width : from.left,
      MARGIN,
      window.innerWidth - box.width - MARGIN,
    )
    // Below the trigger, unless the menu would run off the bottom.
    const below = from.bottom + GAP
    const top =
      below + box.height > window.innerHeight - MARGIN
        ? Math.max(MARGIN, from.top - box.height - GAP)
        : below

    menu.current.style.left = `${Math.round(left)}px`
    menu.current.style.top = `${Math.round(top)}px`
  }, [align])

  // Layout effect: the menu has to be shown before it can be measured, so
  // placing it any later would paint it once in the wrong place.
  useLayoutEffect(() => {
    const element = menu.current
    if (!element) return

    if (open) {
      if (!element.matches(':popover-open')) element.showPopover()
      place()
    } else if (element.matches(':popover-open')) {
      element.hidePopover()
    }
  }, [open, place])

  useEffect(() => {
    if (!open) return

    // The menu is still a DOM child of the anchor even though it paints in the
    // top layer, so one containment check covers the trigger and the items.
    const onPointerDown = (event: PointerEvent) => {
      if (!anchor.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const reposition = () => place()
    // `true` catches the tab strip and the board list, which scroll under it.
    window.addEventListener('scroll', reposition, true)
    window.addEventListener('resize', reposition)
    return () => {
      window.removeEventListener('scroll', reposition, true)
      window.removeEventListener('resize', reposition)
    }
  }, [open, place])

  return (
    <div ref={anchor}>
      {trigger({ open, toggle: () => setOpen((value) => !value) })}

      <div
        ref={menu}
        popover="manual"
        role="menu"
        // `right-auto bottom-auto` undoes the browser's `inset: 0` on popovers,
        // which would otherwise stretch this across the viewport.
        className="fixed right-auto bottom-auto z-30 min-w-44 overflow-hidden rounded-xl border border-line bg-surface px-0 py-1 shadow-lg shadow-black/5"
      >
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              setOpen(false)
              item.onSelect()
            }}
            className={`flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-sm transition-colors disabled:opacity-40 ${
              item.danger ? 'text-danger hover:bg-danger/10' : 'hover:bg-raised'
            }`}
          >
            {item.icon ? <item.icon className="size-4" /> : null}
            {item.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max))
}
