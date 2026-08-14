import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { auth } from '@clerk/nextjs/server'
import { SignIn } from '@clerk/nextjs'
import { Download, Layers, Search, Share2 } from 'lucide-react'
import { BRAND, DESCRIPTION, DEFAULT_TITLE, TAGLINE } from '@/lib/brand'

export const metadata: Metadata = {
  title: DEFAULT_TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/' },
}

const POINTS = [
  {
    icon: Layers,
    title: 'Boards and pages',
    body: 'One infinite canvas per page, as many pages per board as the thought needs.',
  },
  {
    icon: Search,
    title: 'Search what you wrote',
    body: 'Text on every canvas is indexed as you draw, so an old sketch is one query away.',
  },
  {
    icon: Share2,
    title: 'Share a link',
    body: 'Publish any page or whole board read-only. Revoke it and the link dies.',
  },
  {
    icon: Download,
    title: 'Export everything',
    body: 'Every board, page and image as one open JSON file, whenever you want.',
  },
]

export default async function LandingPage() {
  const { userId } = await auth()
  // There is nothing here for someone who already has a workspace.
  if (userId) redirect('/app')

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <span className="flex items-center gap-2.5">
          <span className="size-6 rounded-lg bg-accent" aria-hidden />
          <span className="text-[15px] font-semibold tracking-tight">
            {BRAND}
          </span>
        </span>
        <span className="font-mono text-xs tracking-wider text-muted">
          Invite only
        </span>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-14 px-6 py-10 lg:grid-cols-[1fr_auto] lg:gap-20 lg:py-16">
        <section>
          <h1 className="max-w-xl text-4xl font-semibold tracking-[-0.04em] text-balance sm:text-5xl">
            {TAGLINE}
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted text-pretty">
            Sketch on an infinite canvas, keep the sketches organised into boards
            and pages, and find any of them again by the words written on them.
          </p>

          <ul className="mt-10 grid max-w-lg gap-6 sm:grid-cols-2">
            {POINTS.map(({ icon: Icon, title, body }) => (
              <li key={title}>
                <Icon className="size-5 text-accent" aria-hidden />
                <h2 className="mt-3 text-sm font-semibold tracking-tight">
                  {title}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Hash routing keeps every step of the flow on this page, so the door
            is where the visitor already is rather than a redirect away. */}
        <section className="justify-self-center lg:justify-self-end">
          <SignIn
            routing="hash"
            signUpUrl="/sign-up"
            fallbackRedirectUrl="/app"
          />
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6 text-sm text-muted">
          <span>
            {BRAND} — built on{' '}
            <a
              href="https://github.com/excalidraw/excalidraw"
              className="underline underline-offset-4 hover:text-ink"
              rel="noreferrer noopener"
              target="_blank"
            >
              Excalidraw
            </a>
          </span>
        </div>
      </footer>
    </div>
  )
}
