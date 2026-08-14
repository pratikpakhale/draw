import { BRAND } from '@/lib/brand'

const HINTS: Record<string, string> = {
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:
    'Clerk dashboard → your app → API keys → Publishable key.',
  CLERK_SECRET_KEY: 'Clerk dashboard → your app → API keys → Secret key.',
  BLOB_READ_WRITE_TOKEN:
    'Vercel dashboard → Storage → your Blob store → connect it to this project, then run `vercel env pull`.',
}

/**
 * Stands in for the whole app when a key is missing. Without it the first
 * symptom is a Clerk exception thrown from a provider, which says nothing about
 * what to do next.
 */
export function Setup({ missing }: { missing: string[] }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-6 py-16">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">
        {BRAND}
      </p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight">
        Finish the setup
      </h1>
      <p className="mt-2 text-muted">
        {missing.length === 1
          ? 'One environment variable is missing.'
          : `${missing.length} environment variables are missing.`}{' '}
        Add them to <code className="font-mono text-ink">.env.local</code> and
        restart the dev server.
      </p>

      <ul className="mt-8 space-y-3">
        {missing.map((key) => (
          <li
            key={key}
            className="rounded-card border border-line bg-surface p-4"
          >
            <code className="font-mono text-sm font-medium">{key}</code>
            <p className="mt-1 text-sm text-muted">{HINTS[key]}</p>
          </li>
        ))}
      </ul>
    </main>
  )
}
