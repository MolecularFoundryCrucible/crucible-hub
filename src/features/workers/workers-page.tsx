import { useState } from "react"
import { useQuery, useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi, useHydrated } from "@tanstack/react-router"

import { AdministrationUnavailable } from "@/components/crucible/administrator-view-required"
import {
  CollectionSection,
  CollectionToolbar,
} from "@/components/crucible/collection-browser"
import {
  CollectionLoadError,
  TablePending,
} from "@/components/crucible/collection-state"
import {
  WorkerCoverageWarningIcon,
  WorkerDetailsIcon,
  WorkersRunningIcon,
} from "@/components/crucible/icons"
import { PageHeader } from "@/components/crucible/page-header"
import { PageLayout } from "@/components/crucible/page-layout"
import { RefreshButton } from "@/components/crucible/refresh-button"
import { SegmentedControl } from "@/components/crucible/segmented-control"
import {
  useAdministrationScope,
  useWorkspacePrivilegeMode,
  useWorkspaceScope,
} from "@/components/crucible/workspace-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { accountQueryOptions } from "@/data/crucible/account.queries"
import { canOpenPlatformAdministration } from "@/data/crucible/administration"
import { storesQueryOptions } from "@/data/crucible/resources.queries"
import { workersQueryOptions } from "@/data/crucible/workers.queries"
import type {
  WorkspaceStore,
  WorkspaceWorker,
} from "@/data/crucible/workspace-source"
import { formatTimeSince, formatZonedLocalDateTime } from "@/lib/format"

const route = getRouteApi("/_app/admin/workers")

const title = "Ingestion workers"

const statusOptions = [
  { label: "All", value: "all" },
  { label: "Live", value: "live" },
] as const

const pendingColumns = [
  { label: "Worker" },
  { label: "Status" },
  { label: "Last seen" },
  { className: "hidden @3xl:table-cell", label: "Ingestors" },
  { className: "hidden @4xl:table-cell", label: "Stores" },
  { className: "hidden @xl:table-cell", label: "Version" },
]

type StoreName = (id: string) => string

export function WorkersPage() {
  const scope = useWorkspaceScope()
  const administrationScope = useAdministrationScope()
  const privilegeMode = useWorkspacePrivilegeMode()
  const { data: account } = useSuspenseQuery(accountQueryOptions(scope))
  const allowed = canOpenPlatformAdministration(account, privilegeMode)
  const { status } = route.useSearch()
  const navigate = route.useNavigate()
  const workers = useQuery({
    ...workersQueryOptions(administrationScope),
    enabled: allowed,
  })
  const stores = useQuery({ ...storesQueryOptions(scope), enabled: allowed })
  const [selectedId, setSelectedId] = useState<string>()

  if (!allowed) {
    return (
      <AdministrationUnavailable
        account={account}
        description="Turn on administrator view to see the ingestion workers registered with Crucible."
        title={title}
      />
    )
  }

  const storeName: StoreName = (id) =>
    stores.data?.find((store) => store.id === id)?.display_name ?? id
  const all = workers.data ?? []
  const shown = sortWorkers(
    status === "live" ? all.filter((worker) => worker.live) : all
  )
  const selected = all.find((worker) => worker.worker_id === selectedId)

  return (
    <PageLayout>
      <PageHeader divider={false} title={title} />
      <CollectionSection>
        <CollectionToolbar
          actions={
            <RefreshButton
              label="Refresh ingestion workers"
              onClick={() => void workers.refetch()}
              refreshing={workers.isFetching}
            />
          }
          primary={
            <SegmentedControl
              ariaLabel="Workers to show"
              onValueChange={(value) =>
                void navigate({
                  replace: true,
                  search: { status: value === "live" ? "live" : undefined },
                })
              }
              options={statusOptions}
              value={status ?? "all"}
            />
          }
        />
        {workers.isPending ? (
          <Card>
            <CardContent className="px-0">
              <TablePending
                columns={pendingColumns}
                label="ingestion workers"
              />
            </CardContent>
          </Card>
        ) : workers.isError && !workers.data ? (
          <CollectionLoadError
            label="Ingestion workers"
            retry={() => void workers.refetch()}
          />
        ) : (
          <>
            <WorkerCoverage
              storeName={storeName}
              stores={stores.data}
              workers={all}
            />
            {shown.length === 0 ? (
              <Empty className="min-h-state border">
                <EmptyHeader>
                  <EmptyTitle>
                    {all.length ? "No live workers" : "No ingestion workers"}
                  </EmptyTitle>
                  <EmptyDescription>
                    Workers appear here when they register. Ingestion requests
                    wait in the queue until one is running.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <>
                <Card>
                  <CardContent className="@container px-0">
                    <WorkersTable
                      onOpen={setSelectedId}
                      storeName={storeName}
                      workers={shown}
                    />
                  </CardContent>
                </Card>
                <p
                  className="text-supporting text-muted-foreground"
                  role="status"
                >
                  {shown.length === 1
                    ? "1 worker seen in the last day"
                    : `${shown.length} workers seen in the last day`}
                </p>
              </>
            )}
          </>
        )}
      </CollectionSection>
      <WorkerSheet
        onClose={() => setSelectedId(undefined)}
        storeName={storeName}
        worker={selected}
      />
    </PageLayout>
  )
}

function sortWorkers(workers: readonly WorkspaceWorker[]) {
  return [...workers].sort(
    (left, right) =>
      Number(right.live) - Number(left.live) ||
      right.last_seen_at.localeCompare(left.last_seen_at)
  )
}

export function storesWithoutLiveWorker(
  stores: readonly WorkspaceStore[],
  workers: readonly WorkspaceWorker[]
) {
  const read = new Set(
    workers
      .filter((worker) => worker.live)
      .flatMap((worker) => worker.store_ids)
  )
  return stores.filter((store) => !read.has(store.id))
}

function WorkerCoverage({
  storeName,
  stores,
  workers,
}: {
  storeName: StoreName
  stores: readonly WorkspaceStore[] | undefined
  workers: readonly WorkspaceWorker[]
}) {
  const live = workers.filter((worker) => worker.live)
  if (live.length === 0) {
    return (
      <CoverageLine warning>
        No live worker. Ingestion requests wait in the queue until one
        registers.
      </CoverageLine>
    )
  }
  const ingestors = new Set(
    live.flatMap((worker) => worker.capabilities.map((item) => item.name))
  )
  const read = [...new Set(live.flatMap((worker) => worker.store_ids))]
  const unread = storesWithoutLiveWorker(stores ?? [], workers)
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border bg-card px-4 py-3">
      <CoverageLine>
        {live.length === 1 ? "1 live worker" : `${live.length} live workers`}
        {" runs "}
        {ingestorCount(ingestors.size)}
        {read.length ? ` and reads ${listNames(read.map(storeName))}` : ""}.
      </CoverageLine>
      {unread.length ? (
        <CoverageLine warning>
          No live worker reads{" "}
          {listNames(unread.map((store) => store.display_name))}, so ingestion
          of files stored there waits until one does.
        </CoverageLine>
      ) : null}
    </div>
  )
}

function CoverageLine({
  children,
  warning = false,
}: {
  children: React.ReactNode
  warning?: boolean
}) {
  const Icon = warning ? WorkerCoverageWarningIcon : WorkersRunningIcon
  return (
    <p
      className={
        warning
          ? "flex items-start gap-2 text-body text-warning-text"
          : "flex items-start gap-2 text-body"
      }
    >
      <Icon
        aria-hidden="true"
        className={
          warning
            ? "mt-0.5 size-4 shrink-0"
            : "mt-0.5 size-4 shrink-0 text-success"
        }
      />
      <span>{children}</span>
    </p>
  )
}

function ingestorCount(count: number) {
  return count === 1 ? "1 ingestor" : `${count} ingestors`
}

function listNames(names: readonly string[]) {
  return new Intl.ListFormat("en", { type: "conjunction" }).format(names)
}

function WorkersTable({
  onOpen,
  storeName,
  workers,
}: {
  onOpen: (workerId: string) => void
  storeName: StoreName
  workers: readonly WorkspaceWorker[]
}) {
  return (
    <Table aria-label={title}>
      <TableHeader>
        <TableRow>
          <TableHead>Worker</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Last seen</TableHead>
          <TableHead className="hidden @3xl:table-cell">Ingestors</TableHead>
          <TableHead className="hidden @4xl:table-cell">Stores</TableHead>
          <TableHead className="hidden @xl:table-cell">Version</TableHead>
          <TableHead kind="action">
            <span className="sr-only">Details</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {workers.map((worker) => (
          <TableRow className="align-top" key={worker.worker_id}>
            <TableCell>
              <span
                className="block max-w-64 truncate font-heading text-label"
                title={worker.worker_id}
              >
                {worker.worker_id}
              </span>
            </TableCell>
            <TableCell>
              <Badge variant={worker.live ? "success" : "secondary"}>
                {worker.live ? "Live" : "Offline"}
              </Badge>
            </TableCell>
            <TableCell>
              <TimeSince value={worker.last_seen_at} />
            </TableCell>
            <TableCell className="hidden @3xl:table-cell">
              {ingestorCount(worker.capabilities.length)}
            </TableCell>
            <TableCell className="hidden whitespace-normal @4xl:table-cell">
              {worker.store_ids.length
                ? worker.store_ids.map(storeName).join(", ")
                : "None"}
            </TableCell>
            <TableCell className="hidden @xl:table-cell">
              {worker.worker_version ?? (
                <span className="text-muted-foreground">Unknown</span>
              )}
            </TableCell>
            <TableCell kind="action">
              <Button
                aria-label={`Details for ${worker.worker_id}`}
                onClick={() => onOpen(worker.worker_id)}
                size="icon-sm"
                variant="ghost"
              >
                <WorkerDetailsIcon aria-hidden="true" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function TimeSince({ value }: { value: string }) {
  const hydrated = useHydrated()
  return (
    <time
      className="tabular-nums"
      dateTime={value}
      suppressHydrationWarning
      title={formatZonedLocalDateTime(value) ?? undefined}
    >
      {hydrated ? formatTimeSince(value) : formatZonedLocalDateTime(value)}
    </time>
  )
}

function WorkerSheet({
  onClose,
  storeName,
  worker,
}: {
  onClose: () => void
  storeName: StoreName
  worker: WorkspaceWorker | undefined
}) {
  return (
    <Sheet
      onOpenChange={(open) => (open ? undefined : onClose())}
      open={Boolean(worker)}
    >
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-(--spacing-inspector-width)">
        {worker ? (
          <>
            <SheetHeader className="border-b">
              <SheetTitle className="break-all">{worker.worker_id}</SheetTitle>
              <SheetDescription>
                {worker.live ? "Live" : "Offline"} ingestion worker
              </SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-6 p-4">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-body">
                <Detail label="Last seen">
                  <TimeSince value={worker.last_seen_at} />
                </Detail>
                <Detail
                  label={
                    worker.live
                      ? "Registration expires"
                      : "Registration expired"
                  }
                >
                  {formatZonedLocalDateTime(worker.expires_at)}
                </Detail>
                <Detail label="Registered">
                  {formatZonedLocalDateTime(worker.registered_at)}
                </Detail>
                <Detail label="Versions">
                  Worker {worker.worker_version ?? "unknown"}
                  <br />
                  crucible-ingestion {worker.package_version ?? "unknown"}
                </Detail>
                <Detail label="Stores">
                  {worker.store_ids.length
                    ? worker.store_ids.map(storeName).join(", ")
                    : "None"}
                </Detail>
                <Detail label="Buckets">
                  {worker.buckets.length ? worker.buckets.join(", ") : "None"}
                </Detail>
              </dl>
              <section className="flex flex-col gap-3">
                <h3 className="font-heading text-label">Ingestors</h3>
                {worker.capabilities.length ? (
                  <ul className="flex flex-col divide-y rounded-lg border">
                    {worker.capabilities.map((item) => (
                      <li
                        className="flex flex-col gap-1 px-3 py-2.5"
                        key={item.name}
                      >
                        <span className="font-heading text-label">
                          {item.name}
                        </span>
                        {item.description ? (
                          <span className="text-supporting text-muted-foreground">
                            {item.description}
                          </span>
                        ) : null}
                        {item.file_extensions?.length ? (
                          <span className="flex flex-wrap gap-1">
                            {item.file_extensions.map((extension) => (
                              <Badge key={extension} variant="outline">
                                {extension}
                              </Badge>
                            ))}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-body text-muted-foreground">
                    This worker offers no ingestors.
                  </p>
                )}
              </section>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}

function Detail({
  children,
  label,
}: {
  children: React.ReactNode
  label: string
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-supporting text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  )
}
