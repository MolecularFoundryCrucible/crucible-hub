import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect } from "react"

export const Route = createFileRoute(
  "/_app/admin/service-accounts/$serviceAccountMfid/security"
)({
  component: ServiceAccountSecurityRedirect,
})

function ServiceAccountSecurityRedirect() {
  const { serviceAccountMfid } = Route.useParams()
  const navigate = useNavigate()
  useEffect(() => {
    void navigate({
      params: { serviceAccountMfid },
      replace: true,
      to:
        window.location.hash === "#history"
          ? "/admin/service-accounts/$serviceAccountMfid/sign-in-history"
          : "/admin/service-accounts/$serviceAccountMfid/api-keys",
    })
  }, [navigate, serviceAccountMfid])
  return null
}
