import { createFileRoute } from "@tanstack/react-router"

import { PersonAdminSection } from "@/features/people/person-admin-section"

export const Route = createFileRoute("/_app/users/$userId/api-keys")({
  component: PersonApiKeysPage,
})

function PersonApiKeysPage() {
  return <PersonAdminSection section="api-keys" />
}
