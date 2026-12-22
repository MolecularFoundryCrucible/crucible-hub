import { getGlobalStartContext } from "@tanstack/react-start"
import { createFileRoute } from "@tanstack/react-router"

import { fixtureScenarioSchema } from "@/data/crucible/fixture-scenarios"
import { createWorkspaceFileDownload } from "@/data/crucible/dataset-files.server"
import { safeCrucibleCall } from "@/server/crucible/safe-call.server"

const fileMfidPattern = /^[a-zA-Z0-9_-]{1,255}$/

const fileSignInReasons = new Set([
  "unauthenticated",
  "reauthentication-required",
])

function fileUnavailable(reason: string, returnTo?: string) {
  const search = new URLSearchParams({ reason })
  if (returnTo && fileSignInReasons.has(reason))
    search.set("returnTo", returnTo)
  return new Response(null, {
    status: 303,
    headers: {
      Location: `/hub/files/unavailable?${search}`,
      "Cache-Control": "no-store",
    },
  })
}

export const Route = createFileRoute("/files/$fileMfid/open")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        if (!fileMfidPattern.test(params.fileMfid))
          return fileUnavailable("not-found")
        const scenario = fixtureScenarioSchema.safeParse(
          new URL(request.url).searchParams.get("scenario")
        )
        const result = await safeCrucibleCall(
          getGlobalStartContext()?.correlationId ?? crypto.randomUUID(),
          () =>
            createWorkspaceFileDownload(
              params.fileMfid,
              scenario.success ? scenario.data : undefined,
              request.signal,
              "inline"
            ),
          { operation: "file-open" }
        )
        if (result.status === "error")
          return fileUnavailable(
            result.error.kind,
            `/hub/files/${params.fileMfid}/open`
          )
        if (result.data.status === "unavailable")
          return fileUnavailable("unavailable")
        return new Response(null, {
          status: 302,
          headers: {
            Location: result.data.url,
            "Cache-Control": "no-store",
            "Referrer-Policy": "no-referrer",
          },
        })
      },
    },
  },
})
