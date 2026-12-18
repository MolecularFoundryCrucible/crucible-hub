import {
  publicDataSearchSchema,
  resolveCollectionAffiliation,
} from "@/data/crucible/public-data"
import type {
  PublicDataAccess,
  PublicDataChoice,
} from "@/data/crucible/public-data"
import { z } from "zod"

import {
  collectionFiltersSchema,
  normalizeCollectionFilters,
  sizeBoundFields,
  sizeBoundsSearch,
  validateSizeBounds,
} from "@/data/crucible/collection-filters"
import type { CollectionFilters } from "@/data/crucible/collection-filters"
import {
  collectionOrderingSearchState,
  ownershipAffiliationSchema,
  collectionCursorSchema,
  defaultCollectionOrdering,
  normalizeCollectionQueryOptions,
  resourceSortSchema,
  sortDirectionSchema,
} from "@/data/crucible/collection-query"
import type {
  OwnershipAffiliation,
  CollectionOrdering,
  CollectionQueryOptions,
  NormalizedCollectionQueryOptions,
} from "@/data/crucible/collection-query"
import {
  collectionBrowseSearchFields,
  collectionBrowseSearchState,
  globalDatasetBrowseOptions,
  globalSampleBrowseOptions,
} from "@/data/crucible/collection-browse"
import type { ProjectScope } from "@/data/crucible/data.queries"
import type {
  DatasetFacetFilters,
  SampleFacetFilters,
} from "@/data/crucible/facets"
import {
  facetFilterSearchFields,
  selectedFacetValue,
} from "@/data/crucible/facet-filter-search"

const filterSearchValue = z.string().max(255).optional().catch("")
const selectedFacetSchema = z
  .union([z.literal(true), z.literal("true")])
  .transform(() => true as const)
  .optional()
  .catch(undefined)

export const dataSearchSchema = z.object({
  ...collectionBrowseSearchFields,
  ...facetFilterSearchFields,
  affiliation: filterSearchValue,
  createdFrom: filterSearchValue,
  createdTo: filterSearchValue,
  datasetCursor: collectionCursorSchema,
  direction: filterSearchValue,
  instrumentMfid: filterSearchValue,
  instrumentMfidIsNull: selectedFacetSchema,
  kind: filterSearchValue,
  projectMfid: filterSearchValue,
  projectScope: filterSearchValue,
  publicData: publicDataSearchSchema.optional().catch(undefined),
  sampleCursor: collectionCursorSchema,
  sort: filterSearchValue,
  visibility: filterSearchValue,
})

type DataKind = "datasets" | "samples"
export type DataKindFilter = DataKind
export type DataSearch = z.infer<typeof dataSearchSchema>
export type DataFilterSearch = Omit<
  DataSearch,
  | "datasetCursor"
  | "groupBy"
  | "groupValue"
  | "groupValueIsNull"
  | "groupValueSet"
  | "sampleCursor"
  | "view"
>

type ProjectSelection =
  | { projectMfid?: undefined; projectScope?: undefined }
  | { projectMfid: string; projectScope: ProjectScope }

export type DataFilterValues = CollectionFilters &
  DatasetFacetFilters &
  Pick<NormalizedCollectionQueryOptions, "direction" | "sort"> &
  ProjectSelection &
  SampleFacetFilters & {
    affiliation?: OwnershipAffiliation
    instrumentMfid?: string
    kind: DataKindFilter
    publicData?: PublicDataChoice
  }

type DataFilterField = keyof DataFilterSearch

export type DataFilterError = {
  field: DataFilterField
  message: string
}

export type DataFilterResolution =
  | { filters: DataFilterValues; valid: true }
  | { errors: readonly DataFilterError[]; valid: false }

function collectionOrdering({ direction, sort }: CollectionOrdering) {
  return { direction, sort }
}

const dataKindSchema = z.enum(["samples", "datasets"]).default("samples")
const projectScopeSchema = z.enum(["all", "assigned", "shared"]).optional()
const mfidSchema = z
  .string()
  .trim()
  .min(1, "Choose a resource or clear the filter.")
  .max(255, "The resource identifier is too long.")
  .regex(/^[a-zA-Z0-9_-]+$/, "The resource identifier is not valid.")
  .optional()
const exactFacetValueSchema = z.string().max(255).optional()

const domainFiltersSchema = z
  .object({
    affiliation: ownershipAffiliationSchema.optional(),
    dataFormat: exactFacetValueSchema,
    dataFormatIsNull: z.literal(true).optional(),
    direction: sortDirectionSchema.optional(),
    instrumentMfid: mfidSchema,
    instrumentMfidIsNull: z.literal(true).optional(),
    kind: dataKindSchema,
    measurement: exactFacetValueSchema,
    measurementIsNull: z.literal(true).optional(),
    ownerId: exactFacetValueSchema,
    ownerIdIsNull: z.literal(true).optional(),
    projectMfid: mfidSchema,
    projectScope: projectScopeSchema,
    sampleType: exactFacetValueSchema,
    sampleTypeIsNull: z.literal(true).optional(),
    sessionName: exactFacetValueSchema,
    sessionNameIsNull: z.literal(true).optional(),
    ...sizeBoundFields,
    sort: resourceSortSchema.optional(),
  })
  .superRefine((filters, context) => {
    if (filters.instrumentMfid && filters.instrumentMfidIsNull) {
      addIssue(
        context,
        "instrumentMfid",
        "Choose either an instrument or the unspecified bucket."
      )
    }
    if (filters.ownerId !== undefined && filters.ownerIdIsNull) {
      addIssue(
        context,
        "ownerId",
        "Choose either an owner or the unspecified bucket."
      )
    }
    if (
      (filters.instrumentMfid || filters.instrumentMfidIsNull) &&
      filters.kind !== "datasets"
    ) {
      addIssue(
        context,
        "instrumentMfid",
        "Acquisition instrument filters apply only to datasets."
      )
    }
    if (
      filters.kind !== "samples" &&
      (filters.sampleType !== undefined || filters.sampleTypeIsNull)
    ) {
      addIssue(
        context,
        "sampleType",
        "Sample type filters apply only to samples."
      )
    }
    if (
      filters.kind !== "datasets" &&
      (filters.dataFormat !== undefined ||
        filters.dataFormatIsNull ||
        filters.measurement !== undefined ||
        filters.measurementIsNull ||
        filters.sessionName !== undefined ||
        filters.sessionNameIsNull ||
        filters.sizeMin !== undefined ||
        filters.sizeMax !== undefined)
    ) {
      addIssue(context, "measurement", "Dataset facets apply only to datasets.")
    }
    validateSizeBounds(filters, context)
  })

export function resolveDataFilters(
  search: DataSearch,
  defaultOrdering: CollectionOrdering = defaultCollectionOrdering
): DataFilterResolution {
  const collection = collectionFiltersSchema.safeParse({
    createdFrom: search.createdFrom,
    createdTo: search.createdTo,
    visibility: search.visibility,
  })
  const domain = domainFiltersSchema.safeParse({
    affiliation: search.affiliation,
    dataFormat: selectedFacetValue(
      search.dataFormat,
      search.dataFormatSet,
      search.dataFormatIsNull
    ),
    dataFormatIsNull: search.dataFormatIsNull,
    direction: search.direction,
    instrumentMfid: search.instrumentMfid,
    instrumentMfidIsNull: search.instrumentMfidIsNull,
    kind: search.kind,
    measurement: selectedFacetValue(
      search.measurement,
      search.measurementSet,
      search.measurementIsNull
    ),
    measurementIsNull: search.measurementIsNull,
    ownerId: selectedFacetValue(
      search.ownerId,
      search.ownerIdSet,
      search.ownerIdIsNull
    ),
    ownerIdIsNull: search.ownerIdIsNull,
    projectMfid: search.projectMfid,
    projectScope: search.projectScope,
    sampleType: selectedFacetValue(
      search.sampleType,
      search.sampleTypeSet,
      search.sampleTypeIsNull
    ),
    sampleTypeIsNull: search.sampleTypeIsNull,
    sessionName: selectedFacetValue(
      search.sessionName,
      search.sessionNameSet,
      search.sessionNameIsNull
    ),
    sessionNameIsNull: search.sessionNameIsNull,
    sizeMax: search.sizeMax || undefined,
    sizeMin: search.sizeMin || undefined,
    sort: search.sort,
  })
  if (!collection.success || !domain.success) {
    const issues = [
      ...(collection.success ? [] : collection.error.issues),
      ...(domain.success ? [] : domain.error.issues),
    ]
    return {
      errors: issues.map((issue) => ({
        field: dataFilterField(issue.path[0]),
        message: issue.message,
      })),
      valid: false,
    }
  }

  const projectSelection = domain.data.projectMfid
    ? {
        projectMfid: domain.data.projectMfid,
        projectScope: domain.data.projectScope ?? "all",
      }
    : {}
  const filters: DataFilterValues = {
    ...normalizeCollectionFilters(collection.data),
    ...projectSelection,
    ...(domain.data.affiliation
      ? { affiliation: domain.data.affiliation }
      : {}),
    ...collectionOrdering(
      normalizeCollectionQueryOptions(
        {
          direction: domain.data.sort ? domain.data.direction : undefined,
          sort: domain.data.sort,
        },
        defaultOrdering
      )
    ),
    ...(domain.data.kind === "samples"
      ? {
          ownerId: domain.data.ownerId,
          ownerIdIsNull: domain.data.ownerIdIsNull,
          sampleType: domain.data.sampleType,
          sampleTypeIsNull: domain.data.sampleTypeIsNull,
        }
      : {}),
    ...(domain.data.kind === "datasets"
      ? {
          dataFormat: domain.data.dataFormat,
          dataFormatIsNull: domain.data.dataFormatIsNull,
          instrumentMfid: domain.data.instrumentMfid,
          instrumentMfidIsNull: domain.data.instrumentMfidIsNull,
          measurement: domain.data.measurement,
          measurementIsNull: domain.data.measurementIsNull,
          ownerId: domain.data.ownerId,
          ownerIdIsNull: domain.data.ownerIdIsNull,
          sessionName: domain.data.sessionName,
          sessionNameIsNull: domain.data.sessionNameIsNull,
          sizeMax: domain.data.sizeMax,
          sizeMin: domain.data.sizeMin,
        }
      : {}),
    kind: domain.data.kind,
    ...(search.publicData ? { publicData: search.publicData } : {}),
  }

  return { filters, valid: true }
}

export function applyDataFilters(
  previous: Readonly<Record<string, unknown> & DataSearch>,
  filters: DataFilterValues,
  defaultOrdering: CollectionOrdering = defaultCollectionOrdering
) {
  const ordering = collectionOrderingSearchState(
    filters.sort,
    filters.direction,
    defaultOrdering
  )
  return {
    ...previous,
    ...(previous.view !== "list"
      ? collectionBrowseSearchState({ kind: "all" })
      : {}),
    affiliation: filters.affiliation,
    createdFrom: filters.createdFrom,
    createdTo: filters.createdTo,
    ...facetSearchState(filters),
    datasetCursor: undefined,
    direction: ordering.direction,
    instrumentMfid:
      filters.kind === "datasets" ? filters.instrumentMfid : undefined,
    instrumentMfidIsNull:
      filters.kind === "datasets" ? filters.instrumentMfidIsNull : undefined,
    kind: filters.kind,
    projectMfid: filters.projectMfid,
    projectScope:
      filters.projectScope === "all" ? undefined : filters.projectScope,
    preview: undefined,
    publicData: filters.publicData,
    sampleCursor: undefined,
    sort: ordering.sort,
    visibility: filters.visibility,
  }
}

export function clearDataFilters(
  previous: Readonly<Record<string, unknown> & DataSearch>
) {
  return {
    ...previous,
    affiliation: undefined,
    createdFrom: undefined,
    createdTo: undefined,
    ...emptyFacetSearchState,
    datasetCursor: undefined,
    instrumentMfid: undefined,
    instrumentMfidIsNull: undefined,
    ownerId: undefined,
    ownerIdIsNull: undefined,
    ownerIdSet: undefined,
    kind: previous.kind === "datasets" ? "datasets" : "samples",
    projectMfid: undefined,
    projectScope: undefined,
    preview: undefined,
    publicData: undefined,
    sampleCursor: undefined,
    visibility: undefined,
  }
}

const sampleOnlySearchFields = [
  "sampleCursor",
  "sampleType",
  "sampleTypeIsNull",
  "sampleTypeSet",
] as const
const datasetOnlySearchFields = [
  "dataFormat",
  "dataFormatIsNull",
  "dataFormatSet",
  "datasetCursor",
  "instrumentMfid",
  "instrumentMfidIsNull",
  "measurement",
  "measurementIsNull",
  "measurementSet",
  "sessionName",
  "sessionNameIsNull",
  "sessionNameSet",
  "sizeMax",
  "sizeMin",
] as const

/** The kind a data search without one opens: the one its fields imply, else the account's default data view. */
export function defaultDataKind(
  search: Readonly<Record<string, unknown>>,
  preferred: DataKind | undefined
): DataKind {
  if (sampleOnlySearchFields.some((field) => search[field] !== undefined))
    return "samples"
  if (datasetOnlySearchFields.some((field) => search[field] !== undefined))
    return "datasets"
  return preferred ?? "samples"
}

export function switchDataKind(
  previous: Readonly<Record<string, unknown> & DataSearch>,
  kind: DataKindFilter
) {
  return {
    ...previous,
    ...facetSearchStateForKind(previous, kind),
    datasetCursor: undefined,
    direction: previous.direction,
    instrumentMfid: kind === "datasets" ? previous.instrumentMfid : undefined,
    instrumentMfidIsNull:
      kind === "datasets" ? previous.instrumentMfidIsNull : undefined,
    kind,
    ...groupSearchForKind(previous, kind),
    preview: undefined,
    sampleCursor: undefined,
    sort: previous.sort,
    view: previous.view,
  }
}

function groupSearchForKind(
  previous: Readonly<Record<string, unknown> & DataSearch>,
  kind: DataKindFilter
) {
  const options =
    kind === "samples" ? globalSampleBrowseOptions : globalDatasetBrowseOptions
  const groupBy = options.find(
    (option) => option.value === previous.groupBy
  )?.value
  const keepsValue = groupBy !== undefined
  return {
    groupBy,
    groupValue: keepsValue ? previous.groupValue : undefined,
    groupValueIsNull: keepsValue ? previous.groupValueIsNull : undefined,
    groupValueSet: keepsValue ? previous.groupValueSet : undefined,
  }
}

export function setDataFilterProject(
  filters: DataFilterSearch,
  projectMfid: string | undefined
): DataFilterSearch {
  const normalized = projectMfid?.trim() || undefined
  return {
    ...filters,
    projectMfid: normalized,
    projectScope: normalized ? filters.projectScope : undefined,
  }
}

function facetSearchState(filters: DataFilterValues) {
  return {
    dataFormat: filters.dataFormat,
    dataFormatIsNull: filters.dataFormatIsNull,
    dataFormatSet: filters.dataFormat !== undefined || undefined,
    measurement: filters.measurement,
    measurementIsNull: filters.measurementIsNull,
    measurementSet: filters.measurement !== undefined || undefined,
    ownerId: filters.ownerId,
    ownerIdIsNull: filters.ownerIdIsNull,
    ownerIdSet: filters.ownerId !== undefined || undefined,
    sampleType: filters.sampleType,
    sampleTypeIsNull: filters.sampleTypeIsNull,
    sampleTypeSet: filters.sampleType !== undefined || undefined,
    sessionName: filters.sessionName,
    sessionNameIsNull: filters.sessionNameIsNull,
    sessionNameSet: filters.sessionName !== undefined || undefined,
    ...sizeBoundsSearch(filters),
  }
}

const emptyFacetSearchState = {
  dataFormat: undefined,
  dataFormatIsNull: undefined,
  dataFormatSet: undefined,
  measurement: undefined,
  measurementIsNull: undefined,
  measurementSet: undefined,
  ownerId: undefined,
  ownerIdIsNull: undefined,
  ownerIdSet: undefined,
  sampleType: undefined,
  sampleTypeIsNull: undefined,
  sampleTypeSet: undefined,
  sessionName: undefined,
  sessionNameIsNull: undefined,
  sessionNameSet: undefined,
  sizeMax: undefined,
  sizeMin: undefined,
}

function facetSearchStateForKind(search: DataSearch, kind: DataKindFilter) {
  return {
    ...emptyFacetSearchState,
    ...(kind === "samples"
      ? {
          sampleType: search.sampleType,
          sampleTypeIsNull: search.sampleTypeIsNull,
          sampleTypeSet: search.sampleTypeSet,
          ownerId: search.ownerId,
          ownerIdIsNull: search.ownerIdIsNull,
          ownerIdSet: search.ownerIdSet,
        }
      : {}),
    ...(kind === "datasets"
      ? {
          dataFormat: search.dataFormat,
          dataFormatIsNull: search.dataFormatIsNull,
          dataFormatSet: search.dataFormatSet,
          measurement: search.measurement,
          measurementIsNull: search.measurementIsNull,
          measurementSet: search.measurementSet,
          ownerId: search.ownerId,
          ownerIdIsNull: search.ownerIdIsNull,
          ownerIdSet: search.ownerIdSet,
          sessionName: search.sessionName,
          sessionNameIsNull: search.sessionNameIsNull,
          sessionNameSet: search.sessionNameSet,
          sizeMax: search.sizeMax,
          sizeMin: search.sizeMin,
        }
      : {}),
  }
}

function addIssue(
  context: z.RefinementCtx,
  path: DataFilterField,
  message: string
) {
  context.addIssue({ code: "custom", message, path: [path] })
}

function dataFilterField(field: PropertyKey | undefined): DataFilterField {
  return typeof field === "string" && field in dataSearchSchema.shape
    ? (field as DataFilterField)
    : "kind"
}

export function dataFacetContext(
  filters: DataFilterValues,
  access: PublicDataAccess
) {
  return {
    ...filters,
    affiliation: resolveCollectionAffiliation({
      ...access,
      ownership: filters.affiliation,
      publicData: filters.publicData,
    }),
  }
}

export type DataCollectionQueryFilters = CollectionFilters &
  CollectionQueryOptions &
  DatasetFacetFilters &
  SampleFacetFilters & { instrumentMfid?: string } & (
    | {
        projectMfid?: undefined
        projectMfidIsNull?: undefined
        projectScope?: undefined
      }
    | {
        projectMfid: string
        projectMfidIsNull?: undefined
        projectScope: ProjectScope
      }
    | {
        projectMfid?: undefined
        projectMfidIsNull: true
        projectScope?: undefined
      }
  )

/** The list and count query filters for resolved Data filters. */
export function collectionQueryFilters(
  filters: DataFilterValues,
  access: PublicDataAccess
): DataCollectionQueryFilters {
  const collectionFilters: CollectionFilters = {
    createdFrom: filters.createdFrom,
    createdTo: filters.createdTo,
    visibility: filters.visibility,
  }
  const collectionQuery: CollectionQueryOptions = {
    affiliation: resolveCollectionAffiliation({
      ...access,
      ownership: filters.affiliation,
      publicData: filters.publicData,
    }),
    direction: filters.direction,
    sort: filters.sort,
  }
  const facetFilters: DatasetFacetFilters & SampleFacetFilters = {
    dataFormat: filters.dataFormat,
    dataFormatIsNull: filters.dataFormatIsNull,
    instrumentMfidIsNull: filters.instrumentMfidIsNull,
    measurement: filters.measurement,
    measurementIsNull: filters.measurementIsNull,
    ownerId: filters.ownerId,
    ownerIdIsNull: filters.ownerIdIsNull,
    sampleType: filters.sampleType,
    sampleTypeIsNull: filters.sampleTypeIsNull,
    sessionName: filters.sessionName,
    sessionNameIsNull: filters.sessionNameIsNull,
    sizeMax: filters.sizeMax,
    sizeMin: filters.sizeMin,
  }
  const instrumentFilter = filters.instrumentMfid
    ? { instrumentMfid: filters.instrumentMfid }
    : {}
  return filters.projectMfid
    ? {
        ...collectionFilters,
        ...collectionQuery,
        ...facetFilters,
        ...instrumentFilter,
        projectMfid: filters.projectMfid,
        projectScope: filters.projectScope,
      }
    : {
        ...collectionFilters,
        ...collectionQuery,
        ...facetFilters,
        ...instrumentFilter,
      }
}

/**
 * Filters to show for a link that may be invalid: the valid filters as they
 * are, or the link without its invalid fields, with the errors that removed
 * them.
 */
export function resolveUsableDataFilters(
  search: DataSearch,
  defaultOrdering: CollectionOrdering = defaultCollectionOrdering
): { errors: readonly DataFilterError[]; filters: DataFilterValues } {
  const resolution = resolveDataFilters(search, defaultOrdering)
  if (resolution.valid) return { errors: [], filters: resolution.filters }
  const cleaned: DataSearch = { ...search }
  for (const error of resolution.errors) cleaned[error.field] = undefined
  for (const candidate of [cleaned, { kind: search.kind }, {}]) {
    const retry = resolveDataFilters(candidate, defaultOrdering)
    if (retry.valid)
      return { errors: resolution.errors, filters: retry.filters }
  }
  throw new Error("The default data filters are not valid.")
}
