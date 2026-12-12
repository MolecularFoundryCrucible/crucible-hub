import { getRouteApi, useNavigate } from "@tanstack/react-router"
import { useEffect } from "react"

import { SecurityPanel } from "@/components/crucible/security-section"
import { useWorkspaceScope } from "@/components/crucible/workspace-provider"

import { AccountSignInMethodsSection } from "./account-sign-in-methods-card"
import type { AccountLinkOutcome } from "./account-link-popup"
import { ApiKeysSection } from "./api-keys-section"
import { SessionsSection } from "./sessions-section"
import { SignInHistorySection } from "./sign-in-history-section"

const workspaceRoute = getRouteApi("/_app")

export type SecurityPage = "api-keys" | "sessions" | "sign-in"

const legacyHashPages: Record<string, SecurityPage> = {
  "api-keys": "api-keys",
  history: "sessions",
  sessions: "sessions",
  "sign-in-methods": "sign-in",
}

export function securityPageFromHash(hash: string): SecurityPage | undefined {
  return legacyHashPages[hash.replace(/^#/, "")]
}

const accountPagePaths = {
  "api-keys": "/account/api-keys",
  sessions: "/account/sessions",
  "sign-in": "/account/sign-in",
} as const satisfies Record<SecurityPage, string>

export function accountSecurityPath(page: SecurityPage) {
  return accountPagePaths[page]
}

export function AccountSecurityRedirect() {
  const navigate = useNavigate()
  useEffect(() => {
    const page = securityPageFromHash(window.location.hash) ?? "sign-in"
    void navigate({ replace: true, to: accountPagePaths[page] })
  }, [navigate])
  return null
}

export function AccountApiKeysPage() {
  const scope = useWorkspaceScope()
  const workspace = workspaceRoute.useLoaderData()
  const canCreate =
    workspace.status === "ready" &&
    (workspace.mode === "fixture" || workspace.sessionAuth)
  return (
    <SecurityPanel>
      <ApiKeysSection owner={{ canCreate, kind: "self" }} scope={scope} />
    </SecurityPanel>
  )
}

export function AccountSignInPage({
  linkOutcome,
  onLinkOutcome,
  onLinkOutcomeHandled,
}: {
  linkOutcome?: AccountLinkOutcome
  onLinkOutcome: (outcome: AccountLinkOutcome) => void
  onLinkOutcomeHandled: () => void
}) {
  const scope = useWorkspaceScope()
  return (
    <SecurityPanel>
      <AccountSignInMethodsSection
        linkOutcome={linkOutcome}
        onLinkOutcome={onLinkOutcome}
        onLinkOutcomeHandled={onLinkOutcomeHandled}
        scope={scope}
      />
    </SecurityPanel>
  )
}

export function AccountSessionsPage() {
  const scope = useWorkspaceScope()
  return (
    <SecurityPanel>
      <SessionsSection owner={{ kind: "self" }} scope={scope} />
      <SignInHistorySection scope={scope} />
    </SecurityPanel>
  )
}
