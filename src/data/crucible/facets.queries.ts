import { infiniteQueryOptions } from "@tanstack/react-query"

import type { CollectionFilters } from "./collection-filters"
import { normalizeCollectionFilters } from "./collection-filters"
import type { CollectionQueryOptions } from "./collection-query"
import {
  getWorkspaceDatasetFacets,
  getWorkspaceSampleFacets,
} from "./data.functions"
import type { ProjectScope } from "./data.queries"
import {
  normalizeDatasetFacetFilters,
  normalizeSampleFacetFilters,
} from "./facets"
import type {
  DatasetFacetField,
  DatasetFacetFilters,
  FacetOrdering,
  SampleFacetField,
  SampleFacetFilters,
} from "./facets"
import {
  datasetFacetFields,
  sampleFacetFields,
  withoutFacetField,
} from "./facet-fields"
import { fixtureScenarioFromScope } from "./fixture-scenarios"
import { sameKindPreviousData } from "./pagination"
import type { IdentityScope } from "./query-keys"
import { crucibleKeys } from "./query-keys"
import { unwrapHubResult } from "./result"

const facetPageLimit = 100

export type FacetContext = CollectionFilters &
  Pick<CollectionQueryOptions, "affiliation" | "includeInstrumentAccess"> & {
    instrumentMfid?: string
    instrumentMfidIsNull?: true
    ownerId?: string
    ownerIdIsNull?: true
    projectMfid?: string
    projectMfidIsNull?: true
    projectScope?: ProjectScope
  }

export function sampleFacetQueryOptions(
  scope: IdentityScope,
  field: SampleFacetField,
  filters: FacetContext & SampleFacetFilters,
  options: {
    excludeField?: boolean
    facetQuery?: string
    ordering?: FacetOrdering
  } = {}
) {
  const excludeField = options.excludeField ?? true
  const facetFilters = normalizeSampleFacetFilters(filters)
  const context = {
    ...normalizeFacetContext(filters, excludeField && field === "project"),
    ...(excludeField
      ? withoutSampleFacetField(field, facetFilters)
      : facetFilters),
  }
  const ordering = options.ordering ?? { direction: "asc", sort: "label" }
  return infiniteQueryOptions({
    initialPageParam: undefined as string | undefined,
    queryKey: crucibleKeys.sampleFacets(scope, {
      facetDirection: ordering.direction,
      facetQuery: options.facetQuery,
      facetSort: ordering.sort,
      field,
      ...context,
    }),
    queryFn: async ({ pageParam, signal }) =>
      unwrapHubResult(
        await getWorkspaceSampleFacets({
          data: {
            ...context,
            cursor: pageParam,
            direction: ordering.direction,
            facetQuery: options.facetQuery,
            field,
            limit: facetPageLimit,
            scenario: fixtureScenarioFromScope(scope),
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

export function datasetFacetQueryOptions(
  scope: IdentityScope,
  field: DatasetFacetField,
  filters: FacetContext & DatasetFacetFilters,
  options: {
    excludeField?: boolean
    facetQuery?: string
    ordering?: FacetOrdering
  } = {}
) {
  const excludeField = options.excludeField ?? true
  const facetFilters = {
    ...normalizeDatasetFacetFilters(filters),
    instrumentMfid: filters.instrumentMfid,
    instrumentMfidIsNull: filters.instrumentMfidIsNull,
  }
  const context = {
    ...normalizeFacetContext(filters, excludeField && field === "project"),
    ...(excludeField
      ? withoutDatasetFacetField(field, facetFilters)
      : facetFilters),
  }
  const ordering = options.ordering ?? { direction: "asc", sort: "label" }
  return infiniteQueryOptions({
    initialPageParam: undefined as string | undefined,
    queryKey: crucibleKeys.datasetFacets(scope, {
      facetDirection: ordering.direction,
      facetQuery: options.facetQuery,
      facetSort: ordering.sort,
      field,
      ...context,
    }),
    queryFn: async ({ pageParam, signal }) =>
      unwrapHubResult(
        await getWorkspaceDatasetFacets({
          data: {
            ...context,
            cursor: pageParam,
            direction: ordering.direction,
            facetQuery: options.facetQuery,
            field,
            limit: facetPageLimit,
            scenario: fixtureScenarioFromScope(scope),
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

function normalizeFacetContext(filters: FacetContext, omitProject: boolean) {
  return {
    ...normalizeCollectionFilters(filters),
    ...(filters.affiliation ? { affiliation: filters.affiliation } : {}),
    ...(filters.affiliation === "member" && filters.includeInstrumentAccess
      ? { includeInstrumentAccess: true as const }
      : {}),
    ...(!omitProject && filters.projectMfid
      ? {
          projectMfid: filters.projectMfid,
          projectScope: filters.projectScope ?? "all",
        }
      : !omitProject && filters.projectMfidIsNull
        ? { projectMfidIsNull: true as const }
        : {}),
  }
}

function withoutSampleFacetField(
  field: SampleFacetField,
  filters: SampleFacetFilters
): SampleFacetFilters {
  return normalizeSampleFacetFilters({
    facets: withoutFacetField(sampleFacetFields, filters.facets, field),
  })
}

function withoutDatasetFacetField(
  field: DatasetFacetField,
  filters: DatasetFacetFilters &
    Pick<FacetContext, "instrumentMfid" | "instrumentMfidIsNull">
) {
  const omitInstrument = field === "instrument"
  return {
    ...normalizeDatasetFacetFilters({
      ...filters,
      facets: withoutFacetField(datasetFacetFields, filters.facets, field),
      instrumentMfidIsNull: omitInstrument
        ? undefined
        : filters.instrumentMfidIsNull,
    }),
    ...(!omitInstrument && filters.instrumentMfid
      ? { instrumentMfid: filters.instrumentMfid }
      : {}),
  }
}
