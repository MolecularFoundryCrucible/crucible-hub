import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query"

import {
  getWorkspaceInstrumentFacets,
  getWorkspaceInstrumentMembers,
  getWorkspaceInstrumentOperators,
  getWorkspaceInstruments,
} from "./instruments.functions"
import type { InstrumentAffiliation } from "./collection-query"
import type { FacetOrdering, InstrumentFacetField } from "./facets"
import { fixtureScenarioFromScope } from "./fixture-scenarios"
import { identityScopedPreviousData, sameKindPreviousData } from "./pagination"
import type { IdentityScope } from "./query-keys"
import { crucibleKeys } from "./query-keys"
import { unwrapHubResult } from "./result"
import type {
  WorkspaceInstrumentSort,
  WorkspaceInstrumentStatus,
  WorkspaceSortDirection,
} from "./workspace-source"

export const instrumentPageLimit = 100

export function instrumentsQueryOptions(
  scope: IdentityScope,
  filters: {
    affiliation?: InstrumentAffiliation
    createdFrom?: string
    createdTo?: string
    cursor?: string
    direction?: WorkspaceSortDirection
    includeOwner?: boolean
    includeTotal?: boolean
    instrumentType?: string
    limit: number
    location?: string
    manufacturer?: string
    instrumentTypeIsNull?: true
    manufacturerIsNull?: true
    ownerId?: string
    sort?: WorkspaceInstrumentSort
    status?: WorkspaceInstrumentStatus
  }
) {
  const scenario = fixtureScenarioFromScope(scope)
  return queryOptions({
    queryKey: crucibleKeys.instruments(scope, {
      ...filters,
      includeOwner: filters.includeOwner ?? true,
      includeTotal: filters.includeTotal ?? true,
    }),
    queryFn: async ({ signal }) =>
      unwrapHubResult(
        await getWorkspaceInstruments({
          data: { ...filters, scenario },
          signal,
        })
      ),
    placeholderData: (previousData, previousQuery) =>
      identityScopedPreviousData(scope, previousData, previousQuery),
    ...(scenario ? { retry: false } : {}),
  })
}

export function instrumentsCursorQueryOptions(
  scope: IdentityScope,
  filters: {
    affiliation?: InstrumentAffiliation
    createdFrom?: string
    createdTo?: string
    cursor?: string
    direction?: WorkspaceSortDirection
    includeOwner?: boolean
    includeTotal?: boolean
    instrumentType?: string
    limit: number
    location?: string
    manufacturer?: string
    instrumentTypeIsNull?: true
    manufacturerIsNull?: true
    ownerId?: string
    sort?: WorkspaceInstrumentSort
    status?: WorkspaceInstrumentStatus
  }
) {
  const scenario = fixtureScenarioFromScope(scope)
  return infiniteQueryOptions({
    initialPageParam: filters.cursor,
    queryKey: crucibleKeys.instrumentCursorChain(scope, {
      affiliation: filters.affiliation,
      createdFrom: filters.createdFrom,
      createdTo: filters.createdTo,
      direction: filters.direction,
      includeOwner: filters.includeOwner ?? true,
      includeTotal: filters.includeTotal ?? true,
      initialCursor: filters.cursor ?? null,
      instrumentType: filters.instrumentType,
      limit: filters.limit,
      location: filters.location,
      manufacturer: filters.manufacturer,
      instrumentTypeIsNull: filters.instrumentTypeIsNull,
      manufacturerIsNull: filters.manufacturerIsNull,
      ownerId: filters.ownerId,
      sort: filters.sort,
      status: filters.status,
    }),
    queryFn: async ({ pageParam, signal }) =>
      unwrapHubResult(
        await getWorkspaceInstruments({
          data: {
            affiliation: filters.affiliation,
            createdFrom: filters.createdFrom,
            createdTo: filters.createdTo,
            cursor: pageParam,
            direction: filters.direction,
            includeOwner: filters.includeOwner,
            includeTotal: filters.includeTotal,
            instrumentType: filters.instrumentType,
            limit: filters.limit,
            location: filters.location,
            manufacturer: filters.manufacturer,
            instrumentTypeIsNull: filters.instrumentTypeIsNull,
            manufacturerIsNull: filters.manufacturerIsNull,
            ownerId: filters.ownerId,
            scenario,
            sort: filters.sort,
            status: filters.status,
          },
          signal,
        })
      ),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    placeholderData: (previousData, previousQuery) =>
      identityScopedPreviousData(scope, previousData, previousQuery),
    ...(scenario ? { retry: false } : {}),
  })
}

export function instrumentMembersQueryOptions(
  scope: IdentityScope,
  instrumentMfid: string
) {
  const scenario = fixtureScenarioFromScope(scope)
  return queryOptions({
    queryKey: crucibleKeys.instrumentMembers(scope, instrumentMfid),
    queryFn: async ({ signal }) =>
      unwrapHubResult(
        await getWorkspaceInstrumentMembers({
          data: { instrumentMfid, scenario },
          signal,
        })
      ),
    ...(scenario ? { retry: false } : {}),
  })
}

export function instrumentOperatorsQueryOptions(
  scope: IdentityScope,
  instrumentMfid: string
) {
  const scenario = fixtureScenarioFromScope(scope)
  return queryOptions({
    queryKey: crucibleKeys.instrumentOperators(scope, instrumentMfid),
    queryFn: async ({ signal }) =>
      unwrapHubResult(
        await getWorkspaceInstrumentOperators({
          data: { instrumentMfid, scenario },
          signal,
        })
      ),
    ...(scenario ? { retry: false } : {}),
  })
}

const instrumentFacetPageLimit = 100

export type InstrumentFacetFilters = {
  affiliation?: InstrumentAffiliation
  createdFrom?: string
  createdTo?: string
  instrumentType?: string
  location?: string
  manufacturer?: string
  instrumentTypeIsNull?: true
  manufacturerIsNull?: true
  ownerId?: string
  status?: WorkspaceInstrumentStatus
}

export function instrumentFacetQueryOptions(
  scope: IdentityScope,
  field: InstrumentFacetField,
  filters: InstrumentFacetFilters,
  ordering: FacetOrdering,
  facetQuery?: string
) {
  const scenario = fixtureScenarioFromScope(scope)
  return infiniteQueryOptions({
    initialPageParam: undefined as string | undefined,
    queryKey: crucibleKeys.instrumentFacets(scope, {
      ...filters,
      facetDirection: ordering.direction,
      facetQuery,
      facetSort: ordering.sort,
      field,
    }),
    queryFn: async ({ pageParam, signal }) =>
      unwrapHubResult(
        await getWorkspaceInstrumentFacets({
          data: {
            ...filters,
            cursor: pageParam,
            direction: ordering.direction,
            facetQuery,
            field,
            limit: instrumentFacetPageLimit,
            scenario,
            sort: ordering.sort,
          },
          signal,
        })
      ),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    placeholderData: (previousData, previousQuery) =>
      sameKindPreviousData(scope, { field }, previousData, previousQuery),
  })
}
