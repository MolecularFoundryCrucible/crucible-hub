import { createFileRoute } from "@tanstack/react-router"

import { PersonSecurityRedirect } from "@/features/people/person-admin-section"

export const Route = createFileRoute("/_app/users/$userId/security")({
  component: PersonSecurityRedirect,
})
