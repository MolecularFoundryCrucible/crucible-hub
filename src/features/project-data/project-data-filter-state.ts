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
import { facetChoicesFromSearch } from "@/data/crucible/facet-filter-search"
import {
  datasetFacetFields,
  facetChoicesSchema,
  sampleFacetFields,
} from "@/data/crucible/facet-fields"

const instrumentMfidSchema = z
  .string()
  .min(1, "Choose an acquisition instrument or clear the filter.")
  .max(255, "The acquisition instrument identifier is too long.")
  .regex(
    /^[a-zA-Z0-9_-]+$/,
    "The acquisition instrument identifier is not valid."
  )
  .optional()

export type ProjectDataFilterSearch = {
  createdFrom?: string
  createdTo?: string
  dataFormat?: string | string[]
  dataFormatIsNull?: true
  dataFormatSet?: true
  direction?: string
  instrumentMfid?: string
  instrumentMfidIsNull?: true
  measurement?: string | string[]
  measurementIsNull?: true
  measurementSet?: true
  ownerId?: string | string[]
  ownerIdIsNull?: true
  ownerIdSet?: true
  sampleType?: string | string[]
  sampleTypeIsNull?: true
  sampleTypeSet?: true
  sessionName?: string | string[]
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
    datasetFacets: facetChoicesSchema(datasetFacetFields),
    direction: sortDirectionSchema.optional(),
    instrumentMfid: instrumentMfidSchema,
    instrumentMfidIsNull: z.literal(true).optional(),
    sampleFacets: facetChoicesSchema(sampleFacetFields),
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
    datasetFacets: facetChoicesFromSearch(datasetFacetFields, search),
    direction: search.direction,
    instrumentMfid: search.instrumentMfid,
    instrumentMfidIsNull: search.instrumentMfidIsNull,
    sampleFacets: facetChoicesFromSearch(sampleFacetFields, search),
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
      Object.keys(
        facetChoicesFromSearch(
          {
            dataFormat: datasetFacetFields.dataFormat,
            measurement: datasetFacetFields.measurement,
            sessionName: datasetFacetFields.sessionName,
          },
          search
        )
      ).length > 0 ||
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
    facetChoicesFromSearch(sampleFacetFields, search).sampleType !== undefined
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
        ? { facets: domain.data.sampleFacets }
        : {
            facets: domain.data.datasetFacets,
            instrumentMfid: domain.data.instrumentMfid,
            instrumentMfidIsNull: domain.data.instrumentMfidIsNull,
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
