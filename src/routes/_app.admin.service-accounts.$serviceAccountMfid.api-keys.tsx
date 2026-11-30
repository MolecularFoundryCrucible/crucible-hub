import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"

import { personDisplayName } from "@/components/crucible/person-identity"
import { SecurityPanel } from "@/components/crucible/security-section"
import { useAdministrationScope } from "@/components/crucible/workspace-provider"
import { serviceAccountAdminQueryOptions } from "@/data/crucible/service-accounts.queries"
import { ApiKeysSection } from "@/features/account-profile/api-keys-section"
import { RotateServiceAccountKeyAction } from "@/features/service-accounts/service-account-detail"

export const Route = createFileRoute(
  "/_app/admin/service-accounts/$serviceAccountMfid/api-keys"
)({
  component: ServiceAccountApiKeysPage,
})

function ServiceAccountApiKeysPage() {
  const { serviceAccountMfid } = Route.useParams()
  const administrationScope = useAdministrationScope()
  const { data: serviceAccount } = useSuspenseQuery(
    serviceAccountAdminQueryOptions(administrationScope, serviceAccountMfid)
  )
  if (!serviceAccount) return null
  return (
    <SecurityPanel>
      <ApiKeysSection
        action={
          <RotateServiceAccountKeyAction
            account={serviceAccount}
            scope={administrationScope}
          />
        }
        emptyActiveText="This service account has no active API keys."
        owner={{
          kind: "person",
          name: personDisplayName(serviceAccount),
          userId: serviceAccount.unique_id,
        }}
        scope={administrationScope}
      />
    </SecurityPanel>
  )
}
