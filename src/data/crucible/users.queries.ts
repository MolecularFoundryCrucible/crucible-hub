import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query"

import { fixtureScenarioFromScope } from "./fixture-scenarios"
import { identityScopedPreviousData } from "./pagination"
import type { IdentityScope } from "./query-keys"
import { crucibleKeys } from "./query-keys"
import { unwrapHubResult } from "./result"
import type { ActivityPageParam, UserActivityFilter } from "./user-activity"
import { getWorkspaceUserDetail, getWorkspaceUsers } from "./users.functions"

export const userAdminPageLimit = 50

export function usersCursorQueryOptions(
  scope: IdentityScope,
  filters: {
    activity?: UserActivityFilter
    cursor?: string
    direction?: "asc" | "desc"
    includeTotal?: boolean
    is_service_account?: boolean
    limit: number
    query?: string
    sort?: "name" | "unique_id" | "email" | "username" | "last_active"
  }
) {
  const scenario = fixtureScenarioFromScope(scope)
  const initialPageParam: ActivityPageParam = { cursor: filters.cursor }
  return infiniteQueryOptions({
    initialPageParam,
    queryFn: async ({ pageParam, signal }) => {
      const activityAt = pageParam.activityAt ?? Date.now()
      const page = unwrapHubResult(
        await getWorkspaceUsers({
          data: {
            activity: filters.activity,
            activityAt,
            cursor: pageParam.cursor,
            direction: filters.direction,
            includeTotal: filters.includeTotal,
            is_service_account: filters.is_service_account,
            limit: filters.limit,
            query: filters.query,
            scenario,
            sort: filters.sort,
          },
          signal,
        })
      )
      return { ...page, activityAt }
    },
    placeholderData: (previousData, previousQuery) =>
      identityScopedPreviousData(scope, previousData, previousQuery),
    queryKey: crucibleKeys.userAdminCursorChain(scope, {
      activity: filters.activity,
      direction: filters.direction,
      includeTotal: filters.includeTotal ?? true,
      initialCursor: filters.cursor ?? null,
      is_service_account: filters.is_service_account,
      limit: filters.limit,
      query: filters.query,
      sort: filters.sort,
    }),
    getNextPageParam: (page): ActivityPageParam | undefined =>
      page.nextCursor
        ? { activityAt: page.activityAt, cursor: page.nextCursor }
        : undefined,
    ...(scenario ? { retry: false } : {}),
  })
}

export function userDetailQueryOptions(scope: IdentityScope, userId: string) {
  const scenario = fixtureScenarioFromScope(scope)
  return queryOptions({
    queryKey: crucibleKeys.userAdminDetail(scope, userId),
    queryFn: async ({ signal }) =>
      unwrapHubResult(
        await getWorkspaceUserDetail({
          data: { scenario, userId },
          signal,
        })
      ),
    ...(scenario ? { retry: false } : {}),
  })
}
