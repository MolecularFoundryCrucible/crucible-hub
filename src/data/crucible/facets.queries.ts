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
) {
  const { ownerId, ownerIdIsNull, sampleType, sampleTypeIsNull } = filters
  switch (field) {
    case "owner":
      return { sampleType, sampleTypeIsNull }
    case "sample_type":
      return { ownerId, ownerIdIsNull }
    case "project":
      return { ownerId, ownerIdIsNull, sampleType, sampleTypeIsNull }
    default:
      return field satisfies never
  }
}

function withoutDatasetFacetField(
  field: DatasetFacetField,
  filters: DatasetFacetFilters &
    Pick<FacetContext, "instrumentMfid" | "instrumentMfidIsNull">
) {
  const {
    dataFormat,
    dataFormatIsNull,
    measurement,
    measurementIsNull,
    ownerId,
    ownerIdIsNull,
    sessionName,
    sessionNameIsNull,
    sizeMax,
    sizeMin,
  } = filters
  const instrument = filters.instrumentMfid
    ? { instrumentMfid: filters.instrumentMfid }
    : filters.instrumentMfidIsNull
      ? { instrumentMfidIsNull: true as const }
      : {}
  switch (field) {
    case "owner":
      return {
        sizeMax,
        sizeMin,
        dataFormat,
        dataFormatIsNull,
        ...instrument,
        measurement,
        measurementIsNull,
        sessionName,
        sessionNameIsNull,
      }
    case "instrument":
      return {
        sizeMax,
        sizeMin,
        dataFormat,
        dataFormatIsNull,
        measurement,
        measurementIsNull,
        ownerId,
        ownerIdIsNull,
        sessionName,
        sessionNameIsNull,
      }
    case "data_format":
      return {
        sizeMax,
        sizeMin,
        measurement,
        measurementIsNull,
        ...instrument,
        ownerId,
        ownerIdIsNull,
        sessionName,
        sessionNameIsNull,
      }
    case "measurement":
      return {
        sizeMax,
        sizeMin,
        dataFormat,
        dataFormatIsNull,
        ...instrument,
        ownerId,
        ownerIdIsNull,
        sessionName,
        sessionNameIsNull,
      }
    case "session":
      return {
        sizeMax,
        sizeMin,
        dataFormat,
        dataFormatIsNull,
        ...instrument,
        measurement,
        measurementIsNull,
        ownerId,
        ownerIdIsNull,
      }
    case "project":
      return {
        sizeMax,
        sizeMin,
        dataFormat,
        dataFormatIsNull,
        ...instrument,
        measurement,
        measurementIsNull,
        ownerId,
        ownerIdIsNull,
        sessionName,
        sessionNameIsNull,
      }
    default:
      return field satisfies never
  }
}
