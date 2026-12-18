import { z } from "zod"

export const collectionAffiliationSchema = z.enum(["owner", "member"])
export const ownershipAffiliationSchema = z.enum(["owner"])
export const instrumentAffiliationSchema = z.enum(["owner", "managed"])
const sharedResourceSorts = [
  "created",
  "updated",
  "name",
  "unique_id",
  "project",
  "owner",
] as const
const datasetSortSchema = z.enum([
  ...sharedResourceSorts,
  "measurement",
  "session",
  "data_format",
  "instrument",
  "size",
])
const sampleSortSchema = z.enum([...sharedResourceSorts, "sample_type"])
export const resourceSortSchema = z.enum([
  ...datasetSortSchema.options,
  "sample_type",
])
export const sortDirectionSchema = z.enum(["asc", "desc"])
export const collectionCursorSchema = z
  .string()
  .min(1)
  .max(4096)
  .optional()
  .catch(undefined)

export type CollectionAffiliation = z.infer<typeof collectionAffiliationSchema>
export type OwnershipAffiliation = z.infer<typeof ownershipAffiliationSchema>
export type InstrumentAffiliation = z.infer<typeof instrumentAffiliationSchema>
export type ResourceSort = z.infer<typeof resourceSortSchema>
export type DatasetSort = z.infer<typeof datasetSortSchema>
export type SampleSort = z.infer<typeof sampleSortSchema>

export const resourceSortLabels = {
  created: "Created",
  data_format: "Data format",
  instrument: "Instrument",
  measurement: "Type",
  name: "Name",
  owner: "Owner",
  project: "Project",
  sample_type: "Type",
  session: "Session",
  size: "Size",
  unique_id: "MFID",
  updated: "Updated",
} as const satisfies Record<ResourceSort, string>

/** The sorts the API accepts for a resource kind, in menu order. */
export function resourceSortsFor(kind: "dataset" | "sample") {
  return kind === "dataset"
    ? datasetSortSchema.options
    : sampleSortSchema.options
}
export type SortDirection = z.infer<typeof sortDirectionSchema>

export type CollectionQueryOptions = {
  affiliation?: CollectionAffiliation
  direction?: SortDirection
  includeInstrumentAccess?: true
  sort?: ResourceSort
}

export type CollectionOrdering = {
  direction: SortDirection
  sort: ResourceSort
}

export const defaultCollectionOrdering = {
  direction: "desc",
  sort: "created",
} as const satisfies CollectionOrdering

export type NormalizedCollectionQueryOptions = CollectionQueryOptions &
  CollectionOrdering

export function normalizeCollectionQueryOptions(
  options: CollectionQueryOptions,
  defaultOrdering: CollectionOrdering = defaultCollectionOrdering
): NormalizedCollectionQueryOptions {
  const hasExplicitSort = Boolean(options.sort)
  return {
    ...(options.affiliation ? { affiliation: options.affiliation } : {}),
    ...(options.affiliation === "member" && options.includeInstrumentAccess
      ? { includeInstrumentAccess: true as const }
      : {}),
    direction: hasExplicitSort
      ? (options.direction ?? defaultSortDirection(options.sort))
      : defaultOrdering.direction,
    sort: options.sort ?? defaultOrdering.sort,
  }
}

/** Drops a sort the resource kind cannot use, with its direction. */
export function supportedSortOptions<TOptions extends CollectionQueryOptions>(
  kind: "dataset" | "sample",
  options: TOptions
): TOptions {
  const schema = kind === "dataset" ? datasetSortSchema : sampleSortSchema
  return options.sort === undefined || schema.safeParse(options.sort).success
    ? options
    : { ...options, direction: undefined, sort: undefined }
}

export function datasetSortQuery(sort: ResourceSort): DatasetSort {
  return sort === "sample_type" ? defaultCollectionOrdering.sort : sort
}

export function sampleSortQuery(sort: ResourceSort): SampleSort {
  const parsed = sampleSortSchema.safeParse(sort)
  return parsed.success ? parsed.data : defaultCollectionOrdering.sort
}

const descendingSorts = new Set([
  "created",
  "updated",
  "activity",
  "size",
  "role",
])

/** Dates, sizes, and roles list the newest or largest first; text lists A to Z. */
export function defaultSortDirection(sort: string | undefined): SortDirection {
  return sort && descendingSorts.has(sort) ? "desc" : "asc"
}

export function collectionOrderingSearchState(
  sort: ResourceSort | undefined,
  direction: SortDirection | undefined,
  defaultOrdering: CollectionOrdering = defaultCollectionOrdering
) {
  const normalized = normalizeCollectionQueryOptions(
    { direction, sort },
    defaultOrdering
  )
  if (
    normalized.sort === defaultOrdering.sort &&
    normalized.direction === defaultOrdering.direction
  ) {
    return { direction: undefined, sort: undefined }
  }
  return {
    direction: normalized.direction,
    sort: normalized.sort,
  }
}

/** The dataset affiliation values the API takes for these options. */
export function datasetAffiliationQuery(
  options: Pick<
    CollectionQueryOptions,
    "affiliation" | "includeInstrumentAccess"
  >
): ("instrument" | CollectionAffiliation)[] | undefined {
  if (!options.affiliation) return undefined
  return options.affiliation === "member" && options.includeInstrumentAccess
    ? ["member", "instrument"]
    : [options.affiliation]
}
