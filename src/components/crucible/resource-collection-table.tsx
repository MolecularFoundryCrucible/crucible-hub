import { useId, useMemo } from "react"
import type { ReactNode } from "react"

import {
  ResourceOwnerCell,
  ResourceProjectCell,
} from "@/components/crucible/resource-collection-cells"
import { ResourceCollectionNameCell } from "@/components/crucible/resource-collection-name-cell"
import { useCollectionGroupField } from "@/components/crucible/collection-group-context"
import {
  columnThresholds,
  tableScope,
} from "@/components/crucible/data-table/columns"
import type { DataTableColumn } from "@/components/crucible/data-table/columns"
import { resolveLayout } from "@/components/crucible/data-table/layout"
import { DataTable } from "@/components/crucible/data-table/data-table"
import {
  RESOURCE_COLLECTION_PRIMARY_MIN_WIDTH,
  resourceCollectionLayout,
} from "@/components/crucible/data-table/resource-collection-columns"
import type { ResourceCollectionColumnId } from "@/components/crucible/data-table/resource-collection-columns"
import type { DataTableSort } from "@/components/crucible/data-table/data-table"
import { LocalDateTime } from "@/components/crucible/local-date-time"
import { ResourceFullPageLink } from "@/components/crucible/resource-full-page-link"
import { TableSortControl } from "@/components/crucible/table-sort-control"
import type { TableSortField } from "@/components/crucible/table-sort-control"
import { TruncatedText } from "@/components/ui/truncation-tooltip"
import { resourceSortSchema } from "@/data/crucible/collection-query"
import type {
  ResourceSort,
  SortDirection,
} from "@/data/crucible/collection-query"
import type {
  WorkspaceDataset,
  WorkspaceSample,
} from "@/data/crucible/workspace-source"
import { useEnteringClassName } from "@/hooks/use-entering-keys"
import { resourceDisplayName } from "@/lib/resource-name"

type CollectionResource = WorkspaceDataset | WorkspaceSample
type CollectionResourceKind = "dataset" | "sample"
type SubtypeVisibility = "always" | "compact"

type SharedProps = {
  ariaLabel?: string
  direction: SortDirection
  fromProject?: string
  onSort: (sort: ResourceSort, direction: SortDirection) => void
  showProjectColumn?: boolean
  showSubtypeColumn?: boolean
  sort?: ResourceSort
  subtypeLabel?: string
  subtypeVisibility?: SubtypeVisibility
}

type ResourceCollectionTableProps = SharedProps &
  (
    | { items: readonly WorkspaceDataset[]; kind: "dataset" }
    | { items: readonly WorkspaceSample[]; kind: "sample" }
  )

export function ResourceCollectionTable({
  ariaLabel,
  direction,
  fromProject,
  items,
  kind,
  onSort,
  showProjectColumn: projectColumn = true,
  showSubtypeColumn = false,
  sort,
  subtypeLabel = kind === "dataset" ? "Measurement" : "Sample type",
  subtypeVisibility = "always",
}: ResourceCollectionTableProps) {
  const groupField = useCollectionGroupField()
  const showProjectColumn = projectColumn && groupField !== "project"
  const showOwnerColumn = groupField !== "owner"
  const enterClassName = useEnteringClassName(
    items.map((item) => item.unique_id)
  )
  const scope = `resource-collection-${tableScope(useId())}`

  const columns = useMemo(
    () =>
      resourceCollectionColumns(kind, {
        fromProject,
        subtypeLabel,
        subtypeVisibility,
      }),
    [fromProject, kind, subtypeLabel, subtypeVisibility]
  )

  const layout = useMemo(() => resolveLayout(columns, undefined), [columns])

  const hiddenColumns = useMemo(
    () => [
      ...(showProjectColumn ? [] : ["project"]),
      ...(showOwnerColumn ? [] : ["owner"]),
      ...(showSubtypeColumn ? [] : ["type"]),
    ],
    [showOwnerColumn, showProjectColumn, showSubtypeColumn]
  )

  const typeThreshold = useMemo(
    () =>
      columnThresholds(
        columns.filter((column) => !hiddenColumns.includes(column.id)),
        RESOURCE_COLLECTION_PRIMARY_MIN_WIDTH
      ).type,
    [columns, hiddenColumns]
  )

  const tableSort = useMemo<DataTableSort>(
    () => ({
      active: sort,
      direction,
      onChange: (field, nextDirection) => {
        const parsed = resourceSortSchema.safeParse(field)
        if (parsed.success) onSort(parsed.data, nextDirection)
      },
    }),
    [direction, onSort, sort]
  )

  return (
    <DataTable
      ariaLabel={ariaLabel ?? (kind === "dataset" ? "Datasets" : "Samples")}
      before={
        <>
          <TableSortControl
            direction={direction}
            fields={resourceSortFields}
            onChange={onSort}
            sort={sort}
          />
          {typeThreshold === undefined ? null : (
            <style>{`@container (width >= ${typeThreshold}rem) { .${scope} .resource-collection-subtype-compact [data-resource-context] { display: none } }`}</style>
          )}
        </>
      }
      className={scope}
      data={items}
      getRowId={resourceRowId}
      hiddenColumns={hiddenColumns}
      layout={layout}
      primaryMinWidth={RESOURCE_COLLECTION_PRIMARY_MIN_WIDTH}
      rowClassName={(row) => enterClassName(row.unique_id)}
      sort={tableSort}
    />
  )
}

function resourceCollectionColumns(
  kind: CollectionResourceKind,
  {
    fromProject,
    subtypeLabel,
    subtypeVisibility,
  }: {
    fromProject?: string
    subtypeLabel: string
    subtypeVisibility: SubtypeVisibility
  }
): DataTableColumn<CollectionResource>[] {
  const displayName = (row: CollectionResource) =>
    resourceDisplayName(
      kind,
      "sample_name" in row ? row.sample_name : row.dataset_name
    )
  const subtype = (row: CollectionResource) =>
    "sample_name" in row ? row.sample_type : row.measurement
  const cells: Record<
    ResourceCollectionColumnId,
    (row: CollectionResource) => ReactNode
  > = {
    name: (row) => (
      <ResourceCollectionNameCell
        kind={kind}
        mfid={row.unique_id}
        name={displayName(row)}
        subtype={
          subtype(row) ??
          (kind === "dataset"
            ? "Unspecified measurement"
            : "Unspecified sample type")
        }
        subtypeVisibility={subtypeVisibility}
      />
    ),
    type: (row) => (
      <TruncatedText className="block truncate" label={subtype(row)}>
        {subtype(row) ?? "Unspecified"}
      </TruncatedText>
    ),
    project: (row) => (
      <ResourceProjectCell
        project={row.project}
        projectId={row.project_id}
        relation={row.project_relation}
      />
    ),
    owner: (row) => <ResourceOwnerCell owner={row.owner} />,
    created: (row) => <LocalDateTime fallback="-" value={row.creation_time} />,
    updated: (row) => (
      <LocalDateTime fallback="-" value={row.modification_time} />
    ),
    open: (row) => (
      <ResourceFullPageLink
        fromProject={fromProject}
        kind={kind}
        mfid={row.unique_id}
        name={displayName(row)}
        presentation="table"
      />
    ),
  }
  return resourceCollectionLayout.map((column) => ({
    ...column,
    header: column.id === "type" ? subtypeLabel : column.header,
    cell: cells[column.id],
  }))
}

function resourceRowId(row: CollectionResource) {
  return row.unique_id
}

const resourceSortFields = [
  { field: "name", label: "Name" },
  { field: "created", kind: "date", label: "Created" },
  { field: "updated", kind: "date", label: "Updated" },
] as const satisfies readonly TableSortField<ResourceSort>[]
