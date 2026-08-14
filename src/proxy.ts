import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server'
import { clerkMiddleware } from '@clerk/nextjs/server'

const CONFIGURED = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY,
)

/**
 * The marketing page, shared links and everything a crawler needs stay open;
 * the workspace and its API do not. Anything not listed here requires a
 * session. `/api/share/<id>` is listed because a reader has none — the handlers
 * under it enforce their own rules, and revoking is a DELETE that checks the
 * session itself.
 */
const PUBLIC_PATH =
  /^\/(?:$|s\/|sign-in|sign-up|api\/share\/|robots\.txt|sitemap\.xml|manifest\.webmanifest|opengraph-image|icon)/

const guard = clerkMiddleware(async (auth, request) => {
  const { pathname } = request.nextUrl
  if (PUBLIC_PATH.test(pathname)) return

  const { userId } = await auth()
  if (userId) return

  // A fetch must never be handed a sign-in page to parse as JSON.
  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  }

  await auth.protect()
})

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  if (!CONFIGURED) return
  return guard(request, event)
}

export const config = {
  matcher: [
    '/((?!_next|fonts/|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|txt|webmanifest)).*)',
    '/(api|trpc)(.*)',
    '/__clerk/:path*',
  ],
}
