import type { Metadata } from 'next'
import { SignUp } from '@clerk/nextjs'
import { AuthFrame } from '@/components/AuthFrame'

export const metadata: Metadata = {
  title: 'Sign up',
  robots: { index: false, follow: false },
}

export default function SignUpPage() {
  return (
    <AuthFrame>
      <SignUp />
    </AuthFrame>
  )
}
