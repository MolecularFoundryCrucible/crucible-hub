import { createFileRoute } from "@tanstack/react-router"

import { PersonAdminSection } from "@/features/people/person-admin-section"

export const Route = createFileRoute("/_app/users/$userId/sessions")({
  component: PersonSessionsPage,
})

function PersonSessionsPage() {
  return <PersonAdminSection section="sessions" />
}
