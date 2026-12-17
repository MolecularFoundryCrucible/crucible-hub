import { useHydrated } from "@tanstack/react-router"
import { useId } from "react"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import {
  cellKind,
  columnThresholds,
  fitStyles,
  tableScope,
} from "@/components/crucible/data-table/columns"
import {
  DataTableColgroup,
  tableWidthCss,
} from "@/components/crucible/data-table/markup"
import {
  RESOURCE_COLLECTION_PRIMARY_MIN_WIDTH,
  resourceCollectionLayout,
} from "@/components/crucible/data-table/resource-collection-columns"
import { useTableLayout } from "@/components/crucible/data-table/use-table-layout"
import {
  ResourceList,
  ResourceListItem,
  ResourceListItemContent,
} from "@/components/crucible/resource-list"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { useDelayedFlag } from "@/hooks/use-delayed-flag"
import { cn } from "@/lib/utils"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { TableColumnKind } from "@/components/ui/table"

const rowPlaceholders = ["first", "second", "third", "fourth"] as const

type CollectionTablePendingPresentation =
  | "instruments"
  | "projects"
  | "resources"
  | "resources-scoped"
  | "service-accounts"
  | "user-projects"
  | "users"

type PendingColumn = {
  className?: string
  columnClassName?: string
  kind?: TableColumnKind
  label: string
  name?: boolean
}

type ResourcePendingPresentation = "resources" | "resources-scoped"

const pendingColumns: Record<
  Exclude<CollectionTablePendingPresentation, ResourcePendingPresentation>,
  readonly PendingColumn[]
> = {
  instruments: [
    {
      className: "resource-directory-name",
      columnClassName: "resource-directory-name-column",
      label: "Instrument",
      name: true,
    },
    {
      className: "resource-directory-location",
      columnClassName: "resource-directory-location-column w-column-secondary",
      label: "Location",
    },
    {
      className: "resource-directory-person",
      columnClassName: "resource-directory-person-column",
      label: "Manager",
    },
    {
      className: "resource-directory-date resource-directory-created",
      columnClassName:
        "resource-directory-date-column resource-directory-created-column",
      label: "Created",
      kind: "date",
    },
    {
      className: "resource-directory-date",
      columnClassName: "resource-directory-date-column",
      label: "Last activity",
      kind: "date",
    },
    {
      className: "resource-directory-action",
      columnClassName: "resource-directory-action-column",
      label: "Open",
      kind: "action",
    },
  ],
  projects: [
    {
      className: "resource-directory-name",
      columnClassName: "resource-directory-name-column",
      label: "Project",
      name: true,
    },
    {
      className: "resource-directory-person",
      columnClassName: "resource-directory-person-column",
      label: "Lead",
    },
    {
      className: "resource-directory-role",
      columnClassName: "resource-directory-role-column",
      label: "Role",
    },
    {
      className: "resource-directory-date resource-directory-created",
      columnClassName:
        "resource-directory-date-column resource-directory-created-column",
      label: "Created",
      kind: "date",
    },
    {
      className: "resource-directory-date",
      columnClassName: "resource-directory-date-column",
      label: "Last activity",
      kind: "date",
    },
    {
      className: "resource-directory-action",
      columnClassName: "resource-directory-action-column",
      label: "Open",
      kind: "action",
    },
  ],
  "service-accounts": [
    {
      className: "identity-directory-account",
      columnClassName: "identity-directory-account-column",
      label: "Account",
      name: true,
    },
    {
      className: "identity-directory-mfid",
      columnClassName: "identity-directory-mfid-column w-column-secondary",
      label: "Crucible ID",
    },
    {
      className: "identity-directory-role",
      columnClassName: "identity-directory-role-column",
      label: "Platform role",
    },
    {
      className: "identity-directory-activity",
      columnClassName: "identity-directory-activity-column",
      kind: "date",
      label: "Last active",
    },
    {
      className: "identity-directory-action",
      columnClassName: "identity-directory-action-column",
      kind: "action",
      label: "Open",
    },
  ],
  "user-projects": [
    {
      className: "resource-directory-name",
      columnClassName: "resource-directory-name-column",
      label: "Project",
      name: true,
    },
    {
      className: "resource-directory-person",
      columnClassName: "resource-directory-person-column",
      label: "Lead",
    },
    {
      className: "resource-directory-role",
      columnClassName: "resource-directory-role-column",
      label: "Role",
    },
    {
      className: "resource-directory-date resource-directory-created",
      columnClassName:
        "resource-directory-date-column resource-directory-created-column",
      label: "Created",
      kind: "date",
    },
    {
      className: "resource-directory-date",
      columnClassName: "resource-directory-date-column",
      label: "Updated",
      kind: "date",
    },
    {
      className: "resource-directory-action",
      columnClassName: "resource-directory-action-column",
      label: "Open",
      kind: "action",
    },
  ],
  users: [
    {
      className: "identity-directory-account",
      columnClassName: "identity-directory-account-column",
      label: "Account",
      name: true,
    },
    {
      className: "identity-directory-mfid identity-directory-optional",
      columnClassName:
        "identity-directory-mfid-column identity-directory-optional w-column-id @identity-wide:w-column-id-wide",
      label: "Crucible ID",
    },
    {
      className: "identity-directory-email",
      columnClassName: "identity-directory-email-column w-column-secondary",
      label: "Email",
    },
    {
      className: "identity-directory-role",
      columnClassName: "identity-directory-role-column",
      label: "Platform role",
    },
    {
      className: "identity-directory-activity",
      columnClassName: "identity-directory-activity-column",
      kind: "date",
      label: "Last active",
    },
    {
      className: "identity-directory-action",
      columnClassName: "identity-directory-action-column",
      kind: "action",
      label: "Open",
    },
  ],
}

export function PendingName() {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <Skeleton className="mt-0.5 size-4 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </div>
  )
}

export type PendingTableColumn = {
  className?: string
  kind?: TableColumnKind
  label: string
}

export function TablePending({
  className,
  colgroup,
  columns,
  label,
}: {
  className?: string
  colgroup?: ReactNode
  columns: readonly PendingTableColumn[]
  label: string
}) {
  return (
    <div aria-label={`Loading ${label}`} role="status">
      <Table aria-label={label} className={className}>
        {colgroup}
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead
                className={column.className}
                key={column.label}
                kind={column.kind}
              >
                {column.kind === "action" ? (
                  <span className="sr-only">{column.label}</span>
                ) : (
                  column.label
                )}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rowPlaceholders.slice(0, 3).map((placeholder) => (
            <TableRow key={placeholder}>
              {columns.map((column) => (
                <TableCell
                  className={column.className}
                  key={column.label}
                  kind={column.kind}
                >
                  <Skeleton
                    className={
                      column.kind === "numeric" || column.kind === "action"
                        ? "ml-auto h-4 w-20"
                        : "h-4 w-24 max-w-full"
                    }
                  />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function CollectionTablePending({
  framed = true,
  label,
  omitInstrumentColumn,
  presentation = "resources",
  resourceKind,
  subtypeLabel,
}: {
  framed?: boolean
  label: string
  omitInstrumentColumn?: boolean
  presentation?: CollectionTablePendingPresentation
  resourceKind?: "dataset" | "sample"
  subtypeLabel?: string
}) {
  const table =
    presentation === "resources" || presentation === "resources-scoped" ? (
      <ResourceCollectionPendingTable
        label={label}
        omitInstrumentColumn={omitInstrumentColumn}
        presentation={presentation}
        resourceKind={resourceKind}
        subtypeLabel={subtypeLabel}
      />
    ) : (
      <DirectoryPendingTable presentation={presentation} />
    )
  if (!framed) {
    return (
      <div aria-busy="true" aria-label={`Loading ${label}`} role="status">
        {table}
      </div>
    )
  }
  return (
    <Card aria-busy="true" aria-label={`Loading ${label}`} role="status">
      <CardContent className="px-0">{table}</CardContent>
    </Card>
  )
}

function ResourceCollectionPendingTable({
  label,
  omitInstrumentColumn = false,
  presentation,
  resourceKind = "dataset",
  subtypeLabel = "Type",
}: {
  label: string
  omitInstrumentColumn?: boolean
  presentation: ResourcePendingPresentation
  resourceKind?: "dataset" | "sample"
  subtypeLabel?: string
}) {
  const scope = tableScope(useId())
  const { columns: resolved, customized } = useTableLayout(
    resourceKind === "dataset" ? "datasets" : "samples",
    resourceCollectionLayout(resourceKind)
  )
  const layout = resolved.filter(
    (column) =>
      !(presentation === "resources-scoped" && column.id === "project") &&
      !(omitInstrumentColumn && column.id === "instrument")
  )
  const columns = layout.filter((column) => !column.hidden)
  const widthCss = tableWidthCss(scope, layout, {
    customized,
    primaryMinWidth: RESOURCE_COLLECTION_PRIMARY_MIN_WIDTH,
  })
  const css = customized
    ? widthCss
    : [
        fitStyles(
          scope,
          columnThresholds(columns, RESOURCE_COLLECTION_PRIMARY_MIN_WIDTH)
        ),
        widthCss,
      ].join("\n")
  return (
    <Table
      aria-label={label}
      before={<style>{css}</style>}
      className="data-table table-fixed"
      data-customized={customized || undefined}
      data-table-scope={scope}
    >
      <DataTableColgroup columns={layout} />
      <TableHeader>
        <TableRow>
          {columns.map((column) => {
            const header = column.id === "type" ? subtypeLabel : column.header
            return (
              <TableHead
                className={"className" in column ? column.className : undefined}
                data-column={column.id}
                data-primary={column.primary || undefined}
                key={column.id}
                kind={cellKind(column.kind)}
              >
                {column.kind === "action" ? (
                  <span className="sr-only">{header}</span>
                ) : (
                  header
                )}
              </TableHead>
            )
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rowPlaceholders.map((placeholder) => (
          <TableRow key={placeholder}>
            {columns.map((column) => (
              <TableCell
                className={"className" in column ? column.className : undefined}
                data-column={column.id}
                data-label={column.id === "type" ? subtypeLabel : column.header}
                data-primary={column.primary || undefined}
                key={column.id}
                kind={cellKind(column.kind)}
              >
                {column.id === "name" ? (
                  <PendingName />
                ) : column.kind === "action" ? (
                  <Skeleton className="ml-auto size-7" />
                ) : (
                  <Skeleton className="h-4 w-3/4" />
                )}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function DirectoryPendingTable({
  presentation,
}: {
  presentation: Exclude<
    CollectionTablePendingPresentation,
    ResourcePendingPresentation
  >
}) {
  const columns = pendingColumns[presentation]
  const tableClassName =
    presentation === "users"
      ? "identity-directory-table identity-users-table table-fixed"
      : presentation === "service-accounts"
        ? "identity-directory-table table-fixed"
        : presentation === "projects" || presentation === "user-projects"
          ? "resource-directory-table resource-directory-project-table table-fixed"
          : "resource-directory-table resource-directory-instrument-table table-fixed"
  return (
    <Table className={tableClassName}>
      <colgroup>
        {columns.map((column) => (
          <col className={column.columnClassName} key={column.label} />
        ))}
      </colgroup>
      <TableHeader>
        <TableRow>
          {columns.map((column) => (
            <TableHead
              className={column.className}
              key={column.label}
              kind={column.kind}
            >
              {column.label === "Open" ? (
                <span className="sr-only">Open</span>
              ) : (
                column.label
              )}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rowPlaceholders.map((placeholder) => (
          <TableRow key={placeholder}>
            {columns.map((column) => (
              <TableCell
                className={column.className}
                data-label={column.label}
                key={column.label}
                kind={column.kind}
              >
                {column.name ? (
                  <PendingName />
                ) : column.label === "Open" ? (
                  <Skeleton className="ml-auto size-7" />
                ) : (
                  <Skeleton className="h-4 w-3/4" />
                )}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

const pendingLineWidths = ["w-1/2", "w-3/4"]

export function ResourceListPending({
  density,
  label,
  lines = 3,
  rows = 3,
  trailing = true,
}: {
  density?: "compact" | "default"
  label: string
  lines?: number
  rows?: number
  trailing?: boolean
}) {
  return (
    <>
      <span className="sr-only" role="status">
        Loading {label}
      </span>
      <ResourceList aria-busy="true" aria-label={`Loading ${label}`}>
        {Array.from({ length: rows }, (_, index) => (
          <ResourceListItem key={index}>
            <ResourceListItemContent density={density} layout="responsive">
              <div className="flex min-w-0 flex-1 items-start gap-2">
                <Skeleton className="mt-0.5 size-4 shrink-0" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-2/3" />
                  {Array.from({ length: lines - 1 }, (_slot, line) => (
                    <Skeleton
                      className={cn(
                        "h-3",
                        pendingLineWidths[line % pendingLineWidths.length]
                      )}
                      key={line}
                    />
                  ))}
                </div>
              </div>
              {trailing ? (
                <div className="flex shrink-0 flex-col gap-2 sm:items-end">
                  <Skeleton className="h-3 w-12" />
                  <Skeleton className="h-3 w-28" />
                </div>
              ) : null}
            </ResourceListItemContent>
          </ResourceListItem>
        ))}
      </ResourceList>
    </>
  )
}

export function CollectionLoadError({
  label,
  retry,
}: {
  label: string
  retry: () => void
}) {
  return (
    <Empty className="min-h-state border" role="alert">
      <EmptyHeader>
        <EmptyTitle>{label} could not be loaded</EmptyTitle>
        <Button onClick={retry} variant="outline">
          Retry
        </Button>
      </EmptyHeader>
    </Empty>
  )
}

export function CollectionUpdateStatus({
  label,
  updating,
}: {
  label: string
  updating: boolean
}) {
  const hydrated = useHydrated()
  const announced = useDelayedFlag(updating && hydrated)

  return (
    <p className="sr-only" role="status">
      {announced ? `Updating ${label}…` : null}
    </p>
  )
}

export function CollectionUpdateError({
  label,
  preserved,
  retry,
}: {
  label: string
  preserved: boolean
  retry: () => void
}) {
  return (
    <Card role="alert" size="sm">
      <CardHeader>
        <CardTitle>
          {label} could not be {preserved ? "refreshed" : "loaded"}
        </CardTitle>
        <CardAction>
          <Button onClick={retry} size="sm" variant="outline">
            Retry
          </Button>
        </CardAction>
      </CardHeader>
    </Card>
  )
}

export function PanelState({
  action,
  children,
  description,
  retry,
  retryLabel = "Retry",
  role,
  title,
}: {
  action?: ReactNode
  children?: ReactNode
  description?: string
  retry?: () => void
  retryLabel?: string
  role?: "alert" | "status"
  title: string
}) {
  return (
    <Empty role={role}>
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        {description ? (
          <EmptyDescription>{description}</EmptyDescription>
        ) : null}
      </EmptyHeader>
      {retry ? (
        <Button onClick={retry} size="sm" variant="outline">
          {retryLabel}
        </Button>
      ) : null}
      {action ? <EmptyContent>{action}</EmptyContent> : null}
      {children}
    </Empty>
  )
}

export function PanelUpdateError({
  description,
  retry,
}: {
  description: string
  retry?: () => void
}) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3"
      role="alert"
    >
      <p className="text-body text-muted-foreground">{description}</p>
      {retry ? (
        <Button onClick={retry} size="sm" variant="outline">
          Retry
        </Button>
      ) : null}
    </div>
  )
}
