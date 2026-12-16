import { useSuspenseQuery } from "@tanstack/react-query"
import {
  Outlet,
  createFileRoute,
  redirect,
  retainSearchParams,
} from "@tanstack/react-router"
import { z } from "zod"

import { AppShell } from "@/features/app-shell/app-shell"
import { RootError } from "@/components/crucible/route-error"
import { useReauthenticationNotice } from "@/components/crucible/reauthentication"
import { WorkspaceProvider } from "@/components/crucible/workspace-provider"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { WorkspaceFeatures } from "@/data/crucible/features"
import { accountQueryOptions } from "@/data/crucible/account.queries"
import {
  defaultFixtureScenario,
  fixtureScenarioSchema,
  fixtureServerId,
} from "@/data/crucible/fixture-scenarios"
import { crucibleKeys, identityScope } from "@/data/crucible/query-keys"
import { hubLoginHref } from "@/data/crucible/hub-login-link"
import { getAccountPreferences } from "@/data/crucible/preferences.functions"
import { getWorkspace } from "@/data/crucible/workspace.functions"
import { AccountThemeSync } from "@/hooks/theme-preference"

const preferencesWaitMs = 1000

export const Route = createFileRoute("/_app")({
  validateSearch: z.object({
    scenario: fixtureScenarioSchema.optional().catch(undefined),
  }),
  search: {
    middlewares: [retainSearchParams(["scenario"])],
  },
  loaderDeps: ({ search }) => ({ scenario: search.scenario }),
  loader: async ({ abortController, context, deps, location }) => {
    const scenario = deps.scenario ?? defaultFixtureScenario
    const preferencesRequest = getAccountPreferences({
      data: { scenario: deps.scenario },
      signal: abortController.signal,
    }).catch(() => null)
    const source = await getWorkspace({
      data: { scenario: deps.scenario },
      signal: abortController.signal,
    })
    if (source.status === "unavailable") {
      if (source.authRequired) {
        const current = new URL(location.href, "http://127.0.0.1:3000")
        const pathname = current.pathname.startsWith("/hub/")
          ? current.pathname
          : `/hub${current.pathname}`
        throw redirect({
          href: hubLoginHref(
            source.signInOrigin ?? null,
            `${pathname}${current.search}${current.hash}`
          ),
          reloadDocument: true,
          replace: true,
          headers: { "Cache-Control": "private, no-store" },
        })
      }
      return source
    }

    const scope = identityScope(
      source.mode === "fixture" ? fixtureServerId(scenario) : "crucible-hosted",
      source.workspace.account.unique_id,
      source.privilegeMode
    )
    const { account } = source.workspace
    context.queryClient.setQueryData(
      crucibleKeys.accountProfile(scope),
      account
    )
    const preferences = await Promise.race([
      preferencesRequest,
      new Promise<null>((resolve) =>
        setTimeout(() => resolve(null), preferencesWaitMs)
      ),
    ])
    if (preferences?.status === "ok") {
      context.queryClient.setQueryData(
        crucibleKeys.accountPreferences(scope),
        preferences.data
      )
    }

    return {
      status: "ready" as const,
      mode: source.mode,
      features: source.features,
      privilegeMode: source.privilegeMode,
      sessionAuth: source.sessionAuth ?? false,
      scope,
      theme:
        preferences?.status === "ok"
          ? preferences.data.preferences.theme
          : undefined,
      uploadIngestionEnabled: source.uploadIngestionEnabled,
      uploadsEnabled: source.uploadsEnabled,
    }
  },
  staleTime: Infinity,
  errorComponent: RootError,
  component: WorkspaceLayout,
})

function WorkspaceLayout() {
  const source = Route.useLoaderData()

  if (source.status === "unavailable") {
    return (
      <AppShell>
        <Card className="mx-auto mt-16 max-w-state">
          <CardHeader>
            <CardTitle>Workspace connection pending</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground">
            {source.reason}
          </CardContent>
        </Card>
      </AppShell>
    )
  }

  return (
    <ReadyWorkspace
      features={source.features}
      mode={source.mode}
      privilegeMode={source.privilegeMode}
      sessionAuth={source.sessionAuth}
      scope={source.scope}
      uploadIngestionEnabled={source.uploadIngestionEnabled}
      uploadsEnabled={source.uploadsEnabled}
    />
  )
}

function ReadyWorkspace({
  features,
  mode,
  privilegeMode,
  sessionAuth,
  scope,
  uploadIngestionEnabled,
  uploadsEnabled,
}: {
  features: WorkspaceFeatures
  mode: "api" | "fixture"
  privilegeMode: "elevated" | "normal"
  sessionAuth: boolean
  scope: ReturnType<typeof identityScope>
  uploadIngestionEnabled: boolean
  uploadsEnabled: boolean
}) {
  const { data: account } = useSuspenseQuery(accountQueryOptions(scope))
  useReauthenticationNotice()

  return (
    <WorkspaceProvider
      features={features}
      mode={mode}
      privilegeMode={privilegeMode}
      scope={scope}
      uploadIngestionEnabled={uploadIngestionEnabled}
      uploadsEnabled={uploadsEnabled}
    >
      <AccountThemeSync />
      <AppShell
        account={account}
        privilegeMode={privilegeMode}
        scope={scope}
        sessionAuth={sessionAuth}
      >
        <Outlet />
      </AppShell>
    </WorkspaceProvider>
  )
}
