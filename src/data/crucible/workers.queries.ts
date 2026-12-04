import { queryOptions } from "@tanstack/react-query"

import { fixtureScenarioFromScope } from "./fixture-scenarios"
import type { IdentityScope } from "./query-keys"
import { crucibleKeys } from "./query-keys"
import { unwrapHubResult } from "./result"
import {
  getWorkspaceWorkerDeployment,
  getWorkspaceWorkers,
} from "./workers.functions"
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

export function workerDeploymentQueryOptions(
  scope: IdentityScope,
  name: string
) {
  return queryOptions({
    queryKey: crucibleKeys.workerDeployment(scope, name),
    queryFn: async ({ signal }) =>
      unwrapHubResult(
        await getWorkspaceWorkerDeployment({
          data: { name, scenario: fixtureScenarioFromScope(scope) },
          signal,
        })
      ),
  })
}
