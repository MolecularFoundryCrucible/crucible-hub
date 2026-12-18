import { z } from "zod"

import type { SortDirection } from "./collection-query"
import {
  datasetFacetFields,
  normalizeFacetChoices,
  sampleFacetFields,
} from "./facet-fields"
import type { DatasetFacetChoices, SampleFacetChoices } from "./facet-fields"
import type {
  WorkspacePerson,
  WorkspaceProjectReference,
} from "./workspace-source"

export const sampleFacetFieldSchema = z.enum([
  "sample_type",
  "owner",
  "project",
])
export const datasetFacetFieldSchema = z.enum([
  "session",
  "measurement",
  "data_format",
  "owner",
  "instrument",
  "project",
])
export const instrumentFacetFieldSchema = z.enum([
  "instrument_type",
  "location",
  "manufacturer",
  "owner",
])
export const projectFacetFieldSchema = z.enum(["lead", "role"])
export const facetQuerySchema = z.string().trim().min(1).max(200).optional()
export const facetSortSchema = z.enum(["value", "label", "count"])

export type SampleFacetField = z.infer<typeof sampleFacetFieldSchema>
export type DatasetFacetField = z.infer<typeof datasetFacetFieldSchema>
export type InstrumentFacetField = z.infer<typeof instrumentFacetFieldSchema>
export type ProjectFacetField = z.infer<typeof projectFacetFieldSchema>
export type FacetField =
  | DatasetFacetField
  | InstrumentFacetField
  | ProjectFacetField
  | SampleFacetField
export type FacetSort = z.infer<typeof facetSortSchema>
export type FacetOrdering = {
  direction: SortDirection
  sort: FacetSort
}

export type FacetSelection =
  { kind: "all" } | { kind: "null" } | { kind: "value"; value: string }

export type SampleFacetFilters = { facets?: SampleFacetChoices }

export type DatasetFacetFilters = {
  facets?: DatasetFacetChoices
  instrumentMfidIsNull?: true
  /** Inclusive dataset size bounds in bytes. */
  sizeMax?: number
  sizeMin?: number
}

export type WorkspaceFacetBucket = {
  count: number
  instrument?: {
    instrument_id?: string | null
    instrument_name: string
    unique_id: string
  } | null
  label?: string | null
  lead?: WorkspacePerson | null
  owner?: WorkspacePerson | null
  project?: WorkspaceProjectReference | null
  value: string | null
}

export type WorkspaceFacetPage = {
  field: FacetField
  items: readonly WorkspaceFacetBucket[]
  limit: number
  nextCursor: string | null
}

export function normalizeSampleFacetFilters(
  filters: SampleFacetFilters
): SampleFacetFilters {
  const facets = normalizeFacetChoices(sampleFacetFields, filters.facets)
  return Object.keys(facets).length > 0 ? { facets } : {}
}

export function normalizeDatasetFacetFilters(
  filters: DatasetFacetFilters
): DatasetFacetFilters {
  const facets = normalizeFacetChoices(datasetFacetFields, filters.facets)
  return {
    ...(Object.keys(facets).length > 0 ? { facets } : {}),
    ...(filters.instrumentMfidIsNull ? { instrumentMfidIsNull: true } : {}),
    ...(filters.sizeMin !== undefined ? { sizeMin: filters.sizeMin } : {}),
    ...(filters.sizeMax !== undefined ? { sizeMax: filters.sizeMax } : {}),
  }
}
