import type { DataTableColumnLayout } from "./columns"

export const RESOURCE_COLLECTION_PRIMARY_MIN_WIDTH = 12.5

export type ResourceCollectionColumnId =
  | "name"
  | "type"
  | "project"
  | "owner"
  | "created"
  | "updated"
  | "size"
  | "instrument"
  | "format"
  | "session"
  | "timestamp"
  | "public"
  | "mfid"
  | "open"

type ResourceCollectionColumnLayout = DataTableColumnLayout & {
  id: ResourceCollectionColumnId
}

const leadingColumns = [
  {
    id: "name",
    header: "Name",
    kind: "name",
    primary: true,
    sortField: "name",
    className: "resource-collection-name",
  },
  {
    id: "type",
    header: "Type",
    kind: "text",
    priority: 4,
    className: "resource-collection-type",
  },
  {
    id: "project",
    header: "Project",
    kind: "text",
    width: 16,
    priority: 1,
    sortField: "project",
  },
  {
    id: "owner",
    header: "Owner",
    kind: "person",
    priority: 2,
    sortField: "owner",
  },
  {
    id: "created",
    header: "Created",
    kind: "date",
    priority: 3,
    sortField: "created",
  },
  {
    id: "updated",
    header: "Updated",
    kind: "date",
    priority: 0,
    sortField: "updated",
  },
] as const satisfies readonly ResourceCollectionColumnLayout[]

const openColumn = {
  id: "open",
  header: "Open",
  kind: "action",
  priority: 0,
  className: "resource-collection-action",
} as const satisfies ResourceCollectionColumnLayout

const sharedOptionalColumns = [
  {
    id: "timestamp",
    header: "Timestamp",
    kind: "date",
    priority: 9,
    defaultHidden: true,
  },
  {
    id: "public",
    header: "Public",
    kind: "status",
    priority: 10,
    defaultHidden: true,
  },
  {
    id: "mfid",
    header: "MFID",
    kind: "text",
    width: 12,
    priority: 11,
    defaultHidden: true,
    sortField: "unique_id",
  },
] as const satisfies readonly ResourceCollectionColumnLayout[]

const datasetLayout: readonly ResourceCollectionColumnLayout[] = [
  ...leadingColumns,
  {
    id: "size",
    header: "Size",
    kind: "numeric",
    priority: 5,
    defaultHidden: true,
    sortField: "size",
  },
  {
    id: "instrument",
    header: "Instrument",
    kind: "text",
    priority: 6,
    defaultHidden: true,
    sortField: "instrument",
  },
  {
    id: "format",
    header: "Data format",
    kind: "text",
    priority: 7,
    defaultHidden: true,
    sortField: "data_format",
  },
  {
    id: "session",
    header: "Session",
    kind: "text",
    priority: 8,
    defaultHidden: true,
    sortField: "session",
  },
  ...sharedOptionalColumns,
  openColumn,
]

const sampleLayout: readonly ResourceCollectionColumnLayout[] = [
  ...leadingColumns,
  ...sharedOptionalColumns,
  openColumn,
]

function withTypeSort(
  layout: readonly ResourceCollectionColumnLayout[],
  sortField: "measurement" | "sample_type"
) {
  return layout.map((column) =>
    column.id === "type" ? { ...column, sortField } : column
  )
}

const layouts = {
  dataset: withTypeSort(datasetLayout, "measurement"),
  sample: withTypeSort(sampleLayout, "sample_type"),
}

export function resourceCollectionLayout(kind: "dataset" | "sample") {
  return layouts[kind]
}
