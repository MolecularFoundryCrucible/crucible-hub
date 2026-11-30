import { createFileRoute } from "@tanstack/react-router"

import { AccountSessionsPage } from "@/features/account-profile/security-pages"

export const Route = createFileRoute("/_app/account/sessions")({
  head: () => ({ meta: [{ title: "Sessions | Crucible Hub" }] }),
  component: AccountSessionsPage,
})
