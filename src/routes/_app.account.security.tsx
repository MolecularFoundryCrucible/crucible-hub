import { createFileRoute } from "@tanstack/react-router"

import { AccountSecurityRedirect } from "@/features/account-profile/security-pages"

export const Route = createFileRoute("/_app/account/security")({
  component: AccountSecurityRedirect,
})
