import {
  datasetFacetFields,
  sampleFacetFields,
  withFacetField,
} from "./facet-fields"
import type { FacetChoice } from "./facet-fields"
import { z } from "zod"

import { sortDirectionSchema } from "./collection-query"
import type { ResourceSort, SortDirection } from "./collection-query"
import type { ProjectScope } from "./data.queries"
import type {
  DatasetFacetField,
  DatasetFacetFilters,
  FacetSelection,
  SampleFacetField,
  SampleFacetFilters,
} from "./facets"

export const collectionBrowseSearchFields = {
  groupBy: z
    .enum([
      "sample_type",
      "session",
      "measurement",
      "data_format",
      "owner",
      "instrument",
      "project",
    ])
    .optional()
    .catch(undefined),
  groupDirection: sortDirectionSchema.optional().catch(undefined),
  groupOrder: z.enum(["name", "count"]).optional().catch(undefined),
  groupValue: z.string().max(255).optional().catch(undefined),
  groupValueIsNull: z
    .union([z.literal(true), z.literal("true")])
    .transform(() => true as const)
    .optional()
    .catch(undefined),
  groupValueSet: z
    .union([z.literal(true), z.literal("true")])
    .transform(() => true as const)
    .optional()
    .catch(undefined),
  view: z.enum(["grouped", "list"]).optional().catch(undefined),
}

export type CollectionBrowseSearch = {
  groupBy?: string
  groupDirection?: SortDirection
  groupOrder?: "name" | "count"
  groupValue?: string
  groupValueIsNull?: true
  groupValueSet?: true
  view?: "grouped" | "list"
}

export type CollectionGroupOrder = "name" | "count"

export type CollectionBrowseOption<TField extends string> = {
  label: string
  value: TField
}

export const globalSampleBrowseOptions = [
  { label: "Sample type", value: "sample_type" },
  { label: "Owner", value: "owner" },
  { label: "Primary project", value: "project" },
] as const satisfies readonly CollectionBrowseOption<SampleFacetField>[]

export const projectSampleBrowseOptions = [
  { label: "Sample type", value: "sample_type" },
  { label: "Owner", value: "owner" },
] as const satisfies readonly CollectionBrowseOption<SampleFacetField>[]

export const globalDatasetBrowseOptions = [
  { label: "Measurement", value: "measurement" },
  { label: "Instrument", value: "instrument" },
  { label: "Owner", value: "owner" },
  { label: "Primary project", value: "project" },
  { label: "Session", value: "session" },
  { label: "Data format", value: "data_format" },
] as const satisfies readonly CollectionBrowseOption<DatasetFacetField>[]

export const projectDatasetBrowseOptions = [
  { label: "Measurement", value: "measurement" },
  { label: "Instrument", value: "instrument" },
  { label: "Owner", value: "owner" },
  { label: "Session", value: "session" },
  { label: "Data format", value: "data_format" },
] as const satisfies readonly CollectionBrowseOption<DatasetFacetField>[]

export const instrumentDatasetBrowseOptions = [
  { label: "Measurement", value: "measurement" },
  { label: "Owner", value: "owner" },
  { label: "Primary project", value: "project" },
  { label: "Session", value: "session" },
  { label: "Data format", value: "data_format" },
] as const satisfies readonly CollectionBrowseOption<DatasetFacetField>[]

export function resolveCollectionBrowse<TField extends string>(
  search: CollectionBrowseSearch,
  options: readonly [
    CollectionBrowseOption<TField>,
    ...CollectionBrowseOption<TField>[],
  ],
  defaultGroupBy?: string
) {
  const preferred =
    search.view === undefined
      ? options.find((option) => option.value === defaultGroupBy)?.value
      : undefined
  const field =
    options.find((option) => option.value === search.groupBy)?.value ??
    preferred ??
    options[0].value
  const selection: FacetSelection = search.groupValueIsNull
    ? { kind: "null" }
    : search.groupValueSet
      ? { kind: "value", value: search.groupValue ?? "" }
      : { kind: "all" }
  const order = search.groupOrder === "count" ? "count" : "name"
  return {
    direction: search.groupDirection ?? defaultGroupDirection(order),
    field,
    order,
    selection,
    view:
      search.view === "grouped" || preferred !== undefined ? "grouped" : "list",
  } as const
}

export function collectionGroupOrderSearchState(
  order: CollectionGroupOrder,
  direction: SortDirection
) {
  return {
    groupDirection:
      direction === defaultGroupDirection(order) ? undefined : direction,
    groupOrder: order === "name" ? undefined : order,
  }
}

export function facetOrderingForGroupOrder(
  order: CollectionGroupOrder,
  direction: SortDirection
) {
  return {
    direction,
    sort: order === "count" ? ("count" as const) : ("label" as const),
  }
}

function defaultGroupDirection(order: CollectionGroupOrder): SortDirection {
  return order === "count" ? "desc" : "asc"
}

export function collectionBrowseSearchState(
  selection: FacetSelection
): Pick<
  CollectionBrowseSearch,
  "groupValue" | "groupValueIsNull" | "groupValueSet"
> {
  if (selection.kind === "null") {
    return {
      groupValue: undefined,
      groupValueIsNull: true,
      groupValueSet: undefined,
    }
  }
  if (selection.kind === "value") {
    return {
      groupValue: selection.value,
      groupValueIsNull: undefined,
      groupValueSet: true,
    }
  }
  return {
    groupValue: undefined,
    groupValueIsNull: undefined,
    groupValueSet: undefined,
  }
}

export function clearCollectionGroupFilterSearch(
  field: DatasetFacetField | SampleFacetField
) {
  if (field === "sample_type") {
    return {
      sampleType: undefined,
      sampleTypeIsNull: undefined,
      sampleTypeSet: undefined,
    }
  }
  if (field === "measurement") {
    return {
      measurement: undefined,
      measurementIsNull: undefined,
      measurementSet: undefined,
    }
  }
  if (field === "session") {
    return {
      sessionName: undefined,
      sessionNameIsNull: undefined,
      sessionNameSet: undefined,
    }
  }
  if (field === "data_format") {
    return {
      dataFormat: undefined,
      dataFormatIsNull: undefined,
      dataFormatSet: undefined,
    }
  }
  if (field === "owner") {
    return {
      ownerId: undefined,
      ownerIdIsNull: undefined,
      ownerIdSet: undefined,
    }
  }
  if (field === "instrument") {
    return { instrumentMfid: undefined, instrumentMfidIsNull: undefined }
  }
  return { projectMfid: undefined, projectScope: undefined }
}

function groupChoice(selection: FacetSelection): FacetChoice | undefined {
  if (selection.kind === "value")
    return { unset: false, values: [selection.value] }
  if (selection.kind === "null") return { unset: true, values: [] }
  return undefined
}

function withProjectGroup<
  TFilters extends {
    projectMfid?: string
    projectMfidIsNull?: true
    projectScope?: ProjectScope
  },
>(filters: TFilters, selection: FacetSelection): TFilters {
  const next = { ...filters }
  delete next.projectMfid
  delete next.projectMfidIsNull
  delete next.projectScope
  if (selection.kind === "value") {
    next.projectMfid = selection.value
    next.projectScope = "assigned"
  }
  if (selection.kind === "null") next.projectMfidIsNull = true
  return next
}

export function sampleFiltersForGroup<
  TFilters extends SampleFacetFilters & {
    direction?: SortDirection
    projectMfid?: string
    projectMfidIsNull?: true
    projectScope?: ProjectScope
    sort?: ResourceSort
  },
>(filters: TFilters, field: SampleFacetField, selection: FacetSelection) {
  return withBrowseDefaultSort(
    field === "project"
      ? withProjectGroup(filters, selection)
      : {
          ...filters,
          facets: withFacetField(
            sampleFacetFields,
            filters.facets,
            field,
            groupChoice(selection)
          ),
        }
  )
}

export function datasetFiltersForGroup<
  TFilters extends DatasetFacetFilters & {
    direction?: SortDirection
    instrumentMfid?: string
    projectMfid?: string
    projectMfidIsNull?: true
    projectScope?: ProjectScope
    sort?: ResourceSort
  },
>(filters: TFilters, field: DatasetFacetField, selection: FacetSelection) {
  if (field === "project") {
    return withBrowseDefaultSort(withProjectGroup(filters, selection))
  }
  if (field === "instrument") {
    const next = { ...filters }
    delete next.instrumentMfid
    delete next.instrumentMfidIsNull
    if (selection.kind === "value") next.instrumentMfid = selection.value
    if (selection.kind === "null") next.instrumentMfidIsNull = true
    return withBrowseDefaultSort(next)
  }
  return withBrowseDefaultSort({
    ...filters,
    facets: withFacetField(
      datasetFacetFields,
      filters.facets,
      field,
      groupChoice(selection)
    ),
  })
}

function withBrowseDefaultSort<
  TFilters extends { direction?: SortDirection; sort?: ResourceSort },
>(filters: TFilters) {
  if (filters.sort) {
    return {
      ...filters,
      direction: filters.direction ?? "desc",
    }
  }
  return {
    ...filters,
    direction: "asc" as const,
    sort: "name" as const,
  }
}
