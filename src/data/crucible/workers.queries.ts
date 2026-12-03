import { queryOptions } from "@tanstack/react-query"

import { fixtureScenarioFromScope } from "./fixture-scenarios"
import type { IdentityScope } from "./query-keys"
import { crucibleKeys } from "./query-keys"
import { unwrapHubResult } from "./result"
import { getWorkspaceWorkers } from "./workers.functions"
import type { WorkspaceWorkerKind } from "./workspace-source"

export function workersQueryOptions(
  scope: IdentityScope,
  kind: WorkspaceWorkerKind
) {
  return queryOptions({
    queryKey: crucibleKeys.workers(scope, kind),
    queryFn: async ({ signal }) =>
      unwrapHubResult(
        await getWorkspaceWorkers({
          data: { kind, scenario: fixtureScenarioFromScope(scope) },
          signal,
        })
      ),
  })
}
