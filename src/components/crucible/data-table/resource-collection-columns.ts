import type { DataTableColumnLayout } from "./columns"

export const RESOURCE_COLLECTION_PRIMARY_MIN_WIDTH = 12.5

export type ResourceCollectionColumnId =
  "name" | "type" | "project" | "owner" | "created" | "updated" | "open"

export const resourceCollectionLayout = [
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
  { id: "project", header: "Project", kind: "text", width: 16, priority: 1 },
  { id: "owner", header: "Owner", kind: "person", priority: 2 },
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
  {
    id: "open",
    header: "Open",
    kind: "action",
    priority: 0,
    className: "resource-collection-action",
  },
] as const satisfies readonly (DataTableColumnLayout & {
  id: ResourceCollectionColumnId
})[]
