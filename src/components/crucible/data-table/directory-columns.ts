import type { DataTableColumnLayout } from "./columns"

export const DIRECTORY_PRIMARY_MIN_WIDTH = 12.5

export type ProjectColumnId =
  "name" | "lead" | "role" | "created" | "activity" | "mfid" | "open"

export type InstrumentColumnId =
  | "name"
  | "location"
  | "manager"
  | "status"
  | "created"
  | "activity"
  | "mfid"
  | "open"

const mfidColumn = {
  id: "mfid",
  header: "MFID",
  kind: "text",
  width: 12,
  priority: 9,
  defaultHidden: true,
} as const satisfies DataTableColumnLayout

const openColumn = {
  id: "open",
  header: "Open",
  kind: "action",
  priority: 0,
} as const satisfies DataTableColumnLayout

const createdColumn = {
  id: "created",
  header: "Created",
  kind: "date",
  priority: 3,
  sortField: "created",
} as const satisfies DataTableColumnLayout

const activityColumn = {
  id: "activity",
  header: "Last activity",
  kind: "date",
  priority: 0,
  sortField: "activity",
} as const satisfies DataTableColumnLayout

export const projectCollectionLayout: readonly (DataTableColumnLayout & {
  id: ProjectColumnId
})[] = [
  {
    id: "name",
    header: "Project",
    kind: "name",
    primary: true,
    sortField: "name",
  },
  {
    id: "lead",
    header: "Lead",
    kind: "person",
    priority: 1,
    sortField: "lead",
  },
  {
    id: "role",
    header: "Role",
    kind: "status",
    width: 8,
    priority: 3,
    sortField: "role",
  },
  { ...createdColumn, priority: 2 },
  activityColumn,
  mfidColumn,
  openColumn,
]

export const instrumentCollectionLayout: readonly (DataTableColumnLayout & {
  id: InstrumentColumnId
})[] = [
  {
    id: "name",
    header: "Instrument",
    kind: "name",
    primary: true,
    sortField: "name",
  },
  {
    id: "location",
    header: "Location",
    kind: "text",
    priority: 1,
    sortField: "location",
  },
  {
    id: "manager",
    header: "Manager",
    kind: "person",
    priority: 2,
    sortField: "owner",
  },
  {
    id: "status",
    header: "Status",
    kind: "status",
    width: 9,
    priority: 3,
    sortField: "status",
    defaultHidden: true,
  },
  createdColumn,
  activityColumn,
  mfidColumn,
  openColumn,
]
