import type { Metadata } from 'next'
import { SignIn } from '@clerk/nextjs'
import { AuthFrame } from '@/components/AuthFrame'

export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
}

export default function SignInPage() {
  return (
    <AuthFrame>
      <SignIn />
    </AuthFrame>
  )
}
