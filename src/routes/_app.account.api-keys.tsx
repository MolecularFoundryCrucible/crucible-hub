import { createFileRoute } from "@tanstack/react-router"

import { AccountApiKeysPage } from "@/features/account-profile/security-pages"

export const Route = createFileRoute("/_app/account/api-keys")({
  head: () => ({ meta: [{ title: "API keys | Crucible Hub" }] }),
  component: AccountApiKeysPage,
})
