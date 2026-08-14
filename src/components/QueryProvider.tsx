'use client'

import { useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

/**
 * One cache for the whole workspace, which is what makes switching pages feel
 * like switching tabs rather than opening a file.
 *
 * `staleTime: Infinity` is safe here because this browser is the only writer:
 * every mutation writes its result straight back into the cache, so a refetch
 * could only ever return what we already have. The cost is that a page edited
 * on another device is not picked up until reload — a fair trade for never
 * showing a spinner on a page you have already opened.
 */
export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: Infinity,
            gcTime: 30 * 60 * 1000,
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
            retry: 1,
          },
        },
      }),
  )

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
