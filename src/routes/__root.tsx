import { createRootRoute, redirect } from '@tanstack/react-router'
import { AppShell } from '@/app/app-shell'
import { isOnboardingCompleted } from '@/lib/db/repositories'

const normalizePath = (pathname: string): string => {
  return pathname.replace(/\/$/, '') || '/'
}

export const Route = createRootRoute({
  beforeLoad: async ({ location }) => {
    const path = normalizePath(location.pathname)
    const isPublic = path.endsWith('/onboarding') || path.endsWith('/design')
    if (isPublic) return

    if (!(await isOnboardingCompleted())) {
      throw redirect({ to: '/onboarding' })
    }
  },
  component: AppShell,
})
