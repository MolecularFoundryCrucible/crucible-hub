import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useCallback } from "react"
import { z } from "zod"

import { accountLinkOutcomes } from "@/features/account-profile/account-link-popup"
import type { AccountLinkOutcome } from "@/features/account-profile/account-link-popup"
import { AccountSignInPage } from "@/features/account-profile/security-pages"

export const Route = createFileRoute("/_app/account/sign-in")({
  head: () => ({ meta: [{ title: "Sign-in | Crucible Hub" }] }),
  validateSearch: z.object({
    link: z.enum(accountLinkOutcomes).optional().catch(undefined),
  }),
  component: AccountSignInRoute,
})

function AccountSignInRoute() {
  const { link } = Route.useSearch()
  const navigate = useNavigate()
  const clearLinkOutcome = useCallback(() => {
    void navigate({ replace: true, search: {}, to: "/account/sign-in" })
  }, [navigate])
  const showLinkOutcome = useCallback(
    (outcome: AccountLinkOutcome) => {
      void navigate({
        replace: true,
        search: { link: outcome },
        to: "/account/sign-in",
      })
    },
    [navigate]
  )
  return (
    <AccountSignInPage
      linkOutcome={link}
      onLinkOutcome={showLinkOutcome}
      onLinkOutcomeHandled={clearLinkOutcome}
    />
  )
}
