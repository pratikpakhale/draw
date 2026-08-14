import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { QueryProvider } from '@/components/QueryProvider'
import { WorkspaceShell } from '@/components/WorkspaceShell'

export const metadata: Metadata = {
  title: 'Boards',
  // Everything below /app is one person's private drawings.
  robots: { index: false, follow: false },
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <WorkspaceShell>{children}</WorkspaceShell>
    </QueryProvider>
  )
}
