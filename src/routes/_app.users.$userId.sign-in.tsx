import { createFileRoute } from "@tanstack/react-router"

import { PersonAdminSection } from "@/features/people/person-admin-section"

export const Route = createFileRoute("/_app/users/$userId/sign-in")({
  component: PersonSignInPage,
})

function PersonSignInPage() {
  return <PersonAdminSection section="sign-in" />
}
