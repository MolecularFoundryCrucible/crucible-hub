import { Navigate, getRouteApi, useNavigate } from "@tanstack/react-router"
import { useEffect } from "react"

import { IdentityDetailContentPending } from "@/components/crucible/route-content-pending"
import { UserDetailView } from "@/features/admin/user-detail"
import type { UserDetailSection } from "@/features/admin/user-detail"
import { securityPageFromHash } from "@/features/account-profile/security-pages"
import { usePersonPage } from "@/features/people/person-page"

const route = getRouteApi("/_app/users/$userId")

const personPagePaths = {
  "api-keys": "/users/$userId/api-keys",
  sessions: "/users/$userId/sessions",
  "sign-in": "/users/$userId/sign-in",
} as const

export function PersonAdminSection({
  section,
}: {
  section: Exclude<UserDetailSection, "overview">
}) {
  const { userId } = route.useParams()
  const { administersPerson, administrationScope, adminUserResult } =
    usePersonPage(userId)

  if (administersPerson && adminUserResult.isPending) {
    return <IdentityDetailContentPending kind="person" />
  }
  if (administersPerson && adminUserResult.data) {
    return (
      <UserDetailView
        key={adminUserResult.data.unique_id}
        scope={administrationScope}
        section={section}
        user={adminUserResult.data}
      />
    )
  }
  return <Navigate params={{ userId }} replace to="/users/$userId" />
}

export function PersonSecurityRedirect() {
  const { userId } = route.useParams()
  const navigate = useNavigate()
  useEffect(() => {
    const page = securityPageFromHash(window.location.hash) ?? "sign-in"
    void navigate({
      params: { userId },
      replace: true,
      to: personPagePaths[page],
    })
  }, [navigate, userId])
  return null
}
