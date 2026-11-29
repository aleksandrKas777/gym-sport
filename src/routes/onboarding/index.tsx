import { createFileRoute } from '@tanstack/react-router'
import { OnboardingFlow } from '@/features/onboarding'

export const Route = createFileRoute('/onboarding/')({
  component: OnboardingFlow,
})
