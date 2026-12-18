import { resolveCollectionAffiliation } from "@/data/crucible/public-data"
import type {
  PublicDataAccess,
  PublicDataChoice,
} from "@/data/crucible/public-data"
import { z } from "zod"

import {
  collectionFiltersSchema,
  normalizeCollectionFilters,
  sizeBoundFields,
  validateSizeBounds,
} from "@/data/crucible/collection-filters"
import type { CollectionFilters } from "@/data/crucible/collection-filters"
import {
  defaultCollectionOrdering,
  normalizeCollectionQueryOptions,
  resourceSortSchema,
  sortDirectionSchema,
} from "@/data/crucible/collection-query"
import type {
  CollectionOrdering,
  NormalizedCollectionQueryOptions,
} from "@/data/crucible/collection-query"
import type {
  DatasetFacetFilters,
  SampleFacetFilters,
} from "@/data/crucible/facets"
import { selectedFacetValue } from "@/data/crucible/facet-filter-search"

const instrumentMfidSchema = z
  .string()
  .min(1, "Choose an acquisition instrument or clear the filter.")
  .max(255, "The acquisition instrument identifier is too long.")
  .regex(
    /^[a-zA-Z0-9_-]+$/,
    "The acquisition instrument identifier is not valid."
  )
  .optional()

const exactFacetValueSchema = z.string().max(255).optional()

export type ProjectDataFilterSearch = {
  createdFrom?: string
  createdTo?: string
  dataFormat?: string
  dataFormatIsNull?: true
  dataFormatSet?: true
  direction?: string
  instrumentMfid?: string
  instrumentMfidIsNull?: true
  measurement?: string
  measurementIsNull?: true
  measurementSet?: true
  ownerId?: string
  ownerIdIsNull?: true
  ownerIdSet?: true
  sampleType?: string
  sampleTypeIsNull?: true
  sampleTypeSet?: true
  sessionName?: string
  sessionNameIsNull?: true
  sessionNameSet?: true
  sizeMax?: string
  sizeMin?: string
  publicData?: PublicDataChoice
  sort?: string
  visibility?: string
}

export type ProjectDataCollectionFilters = CollectionFilters &
  DatasetFacetFilters &
  Pick<NormalizedCollectionQueryOptions, "direction" | "sort"> &
  SampleFacetFilters & {
    affiliation?: "member"
    instrumentMfid?: string
    publicData?: PublicDataChoice
  }

export type ProjectDataFilterError = {
  field: keyof ProjectDataFilterSearch
  message: string
}

export type ProjectDataFilterResolution =
  | { filters: ProjectDataCollectionFilters; valid: true }
  | { errors: readonly ProjectDataFilterError[]; valid: false }

const domainFiltersSchema = z
  .object({
    dataFormat: exactFacetValueSchema,
    dataFormatIsNull: z.literal(true).optional(),
    direction: sortDirectionSchema.optional(),
    instrumentMfid: instrumentMfidSchema,
    instrumentMfidIsNull: z.literal(true).optional(),
    measurement: exactFacetValueSchema,
    measurementIsNull: z.literal(true).optional(),
    ownerId: exactFacetValueSchema,
    ownerIdIsNull: z.literal(true).optional(),
    sampleType: exactFacetValueSchema,
    sampleTypeIsNull: z.literal(true).optional(),
    sessionName: exactFacetValueSchema,
    sessionNameIsNull: z.literal(true).optional(),
    ...sizeBoundFields,
    sort: resourceSortSchema.optional(),
  })
  .superRefine((filters, context) => {
    validateSizeBounds(filters, context)
    if (filters.instrumentMfid && filters.instrumentMfidIsNull) {
      context.addIssue({
        code: "custom",
        message: "Choose either an instrument or the unspecified bucket.",
        path: ["instrumentMfid"],
      })
    }
    if (filters.ownerId !== undefined && filters.ownerIdIsNull) {
      context.addIssue({
        code: "custom",
        message: "Choose either an owner or the unspecified bucket.",
        path: ["ownerId"],
      })
    }
  })

function orderingOnly({ direction, sort }: CollectionOrdering) {
  return { direction, sort }
}

export function resolveProjectDataFilters(
  search: ProjectDataFilterSearch,
  kind: "datasets" | "samples",
  defaultOrdering: CollectionOrdering = defaultCollectionOrdering,
  access?: PublicDataAccess
): ProjectDataFilterResolution {
  const collection = collectionFiltersSchema.safeParse({
    createdFrom: search.createdFrom,
    createdTo: search.createdTo,
    visibility: search.visibility,
  })
  const domain = domainFiltersSchema.safeParse({
    dataFormat: selectedFacetValue(
      search.dataFormat,
      search.dataFormatSet,
      search.dataFormatIsNull
    ),
    dataFormatIsNull: search.dataFormatIsNull,
    direction: search.direction,
    instrumentMfid: search.instrumentMfid,
    instrumentMfidIsNull: search.instrumentMfidIsNull,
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
  const issues = [
    ...(collection.success ? [] : collection.error.issues),
    ...(domain.success ? [] : domain.error.issues),
  ]
  if (
    kind === "samples" &&
    (search.instrumentMfid !== undefined ||
      search.instrumentMfidIsNull ||
      search.dataFormatSet ||
      search.dataFormatIsNull ||
      search.measurementSet ||
      search.measurementIsNull ||
      search.sessionNameSet ||
      search.sessionNameIsNull ||
      search.sizeMin ||
      search.sizeMax)
  ) {
    issues.push({
      code: "custom",
      message: "Dataset filters apply only to datasets.",
      path: ["instrumentMfid"],
    })
  }
  if (
    kind === "datasets" &&
    (search.sampleTypeSet || search.sampleTypeIsNull)
  ) {
    issues.push({
      code: "custom",
      message: "Sample type filters apply only to samples.",
      path: ["sampleType"],
    })
  }
  if (issues.length || !collection.success || !domain.success) {
    return {
      errors: issues.map((issue) => ({
        field: issue.path[0] as keyof ProjectDataFilterSearch,
        message: issue.message,
      })),
      valid: false,
    }
  }

  const affiliation = access
    ? resolveCollectionAffiliation({ ...access, publicData: search.publicData })
    : undefined
  return {
    filters: {
      ...(affiliation === "member" ? { affiliation } : {}),
      ...(search.publicData ? { publicData: search.publicData } : {}),
      ...normalizeCollectionFilters(collection.data),
      ...orderingOnly(
        normalizeCollectionQueryOptions(
          {
            direction: domain.data.sort ? domain.data.direction : undefined,
            sort: domain.data.sort,
          },
          defaultOrdering
        )
      ),
      ...(kind === "samples"
        ? {
            sampleType: domain.data.sampleType,
            sampleTypeIsNull: domain.data.sampleTypeIsNull,
            ownerId: domain.data.ownerId,
            ownerIdIsNull: domain.data.ownerIdIsNull,
          }
        : {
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
          }),
    },
    valid: true,
  }
}

/**
 * Filters to show for a link that may be invalid: the valid filters as they
 * are, or the link without its invalid fields.
 */
export function resolveUsableProjectDataFilters(
  search: ProjectDataFilterSearch,
  kind: "datasets" | "samples",
  defaultOrdering: CollectionOrdering = defaultCollectionOrdering,
  access?: PublicDataAccess
): ProjectDataCollectionFilters {
  const resolution = resolveProjectDataFilters(
    search,
    kind,
    defaultOrdering,
    access
  )
  if (resolution.valid) return resolution.filters
  const cleaned: ProjectDataFilterSearch = { ...search }
  for (const error of resolution.errors) cleaned[error.field] = undefined
  for (const candidate of [cleaned, {}]) {
    const retry = resolveProjectDataFilters(
      candidate,
      kind,
      defaultOrdering,
      access
    )
    if (retry.valid) return retry.filters
  }
  throw new Error("The default project data filters are not valid.")
}
