import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"

import { SecurityPanel } from "@/components/crucible/security-section"
import { useAdministrationScope } from "@/components/crucible/workspace-provider"
import { serviceAccountAdminQueryOptions } from "@/data/crucible/service-accounts.queries"
import { SignInHistorySection } from "@/features/account-profile/sign-in-history-section"

export const Route = createFileRoute(
  "/_app/admin/service-accounts/$serviceAccountMfid/sign-in-history"
)({
  component: ServiceAccountSignInHistoryPage,
})

function ServiceAccountSignInHistoryPage() {
  const { serviceAccountMfid } = Route.useParams()
  const administrationScope = useAdministrationScope()
  const { data: serviceAccount } = useSuspenseQuery(
    serviceAccountAdminQueryOptions(administrationScope, serviceAccountMfid)
  )
  if (!serviceAccount) return null
  return (
    <SecurityPanel>
      <SignInHistorySection
        scope={administrationScope}
        userId={serviceAccount.unique_id}
      />
    </SecurityPanel>
  )
}
