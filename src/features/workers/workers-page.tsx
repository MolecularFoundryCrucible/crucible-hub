import { useState } from "react"
import { useQuery, useSuspenseQuery } from "@tanstack/react-query"
import { Link, getRouteApi } from "@tanstack/react-router"

import { AdministrationUnavailable } from "@/components/crucible/administrator-view-required"
import {
  CollectionSection,
  CollectionToolbar,
} from "@/components/crucible/collection-browser"
import {
  CollectionLoadError,
  TablePending,
} from "@/components/crucible/collection-state"
import { WorkerDetailsIcon } from "@/components/crucible/icons"
import { PageHeader } from "@/components/crucible/page-header"
import { PageLayout } from "@/components/crucible/page-layout"
import { RefreshButton } from "@/components/crucible/refresh-button"
import { SegmentedControl } from "@/components/crucible/segmented-control"
import { SelectableTextLink } from "@/components/crucible/selectable-text-link"
import { TimeSince } from "@/components/crucible/time-since"
import {
  useAdministrationScope,
  useWorkspacePrivilegeMode,
  useWorkspaceScope,
} from "@/components/crucible/workspace-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
  WorkspaceWorker,
  WorkspaceWorkerDeployment,
  WorkspaceWorkerKind,
  WorkspaceWorkers,
} from "@/data/crucible/workspace-source"
import { formatZonedLocalDateTime } from "@/lib/format"

import type { WorkerStatus } from "./worker-kind"
import { kindCopy, workerStatus, workerStatusBadges } from "./worker-kind"

const route = getRouteApi("/_app/admin/workers/")

const title = "Workers"

const kindOptions = [
  { label: "Ingestion", value: "ingestion" },
  { label: "Post-processing", value: "postprocessing" },
] as const

const statusOptions = [
  { label: "All", value: "all" },
  { label: "Running", value: "running" },
] as const

const pendingColumns = [
  { label: "Deployment" },
  { label: "Status" },
  { label: "Last seen" },
  { className: "hidden @3xl:table-cell", label: "Capabilities" },
  { className: "hidden @xl:table-cell", label: "Version" },
]

type StoreName = (id: string) => string

type WorkerRow = {
  declaration: WorkspaceWorker | WorkspaceWorkerDeployment
  deployment?: WorkspaceWorkerDeployment
  id: string
  name: string
  pods: readonly WorkspaceWorker[]
  status: WorkerStatus
}

export function WorkersPage() {
  const scope = useWorkspaceScope()
  const administrationScope = useAdministrationScope()
  const privilegeMode = useWorkspacePrivilegeMode()
  const { data: account } = useSuspenseQuery(accountQueryOptions(scope))
  const allowed = canOpenPlatformAdministration(account, privilegeMode)
  const search = route.useSearch()
  const kind: WorkspaceWorkerKind = search.kind ?? "ingestion"
  const copy = kindCopy[kind]
  const navigate = route.useNavigate()
  const workers = useQuery({
    ...workersQueryOptions(administrationScope, kind),
    enabled: allowed,
  })
  const stores = useQuery({ ...storesQueryOptions(scope), enabled: allowed })
  const [selectedId, setSelectedId] = useState<string>()

  if (!allowed) {
    return (
      <AdministrationUnavailable
        account={account}
        description="Turn on administrator view to see the workers registered with Crucible."
        title={title}
      />
    )
  }

  const storeName: StoreName = (id) =>
    stores.data?.find((store) => store.id === id)?.display_name ?? id
  const all = workerRows(workers.data)
  const shown =
    search.status === "running"
      ? all.filter((row) => row.status === "running")
      : all
  const deployments = shown.filter((row) => row.deployment)
  const unmanaged = shown.filter((row) => !row.deployment)
  const selected = unmanaged.find((row) => row.id === selectedId)

  return (
    <PageLayout>
      <PageHeader divider={false} title={title} />
      <CollectionSection>
        <CollectionToolbar
          actions={
            <RefreshButton
              label="Refresh workers"
              onClick={() => void workers.refetch()}
              refreshing={workers.isFetching}
            />
          }
          filters={
            <SegmentedControl
              ariaLabel="Workers to show"
              onValueChange={(value) =>
                void navigate({
                  replace: true,
                  search: (previous) => ({
                    ...previous,
                    status: value === "running" ? "running" : undefined,
                  }),
                })
              }
              options={statusOptions}
              value={search.status ?? "all"}
            />
          }
          primary={
            <SegmentedControl
              ariaLabel="Kind of worker"
              onValueChange={(value) =>
                void navigate({
                  replace: true,
                  search: (previous) => ({
                    ...previous,
                    kind: value === "postprocessing" ? value : undefined,
                  }),
                })
              }
              options={kindOptions}
              value={kind}
            />
          }
        />
        {workers.isPending ? (
          <Card>
            <CardContent className="px-0">
              <TablePending columns={pendingColumns} label="workers" />
            </CardContent>
          </Card>
        ) : workers.isError && !workers.data ? (
          <CollectionLoadError
            label="Workers"
            retry={() => void workers.refetch()}
          />
        ) : shown.length === 0 ? (
          <Empty className="min-h-state border">
            <EmptyHeader>
              <EmptyTitle>
                {all.length ? "No running workers" : copy.empty}
              </EmptyTitle>
              <EmptyDescription>
                Workers appear here when they register. {copy.waiting}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            {deployments.length ? (
              <Card>
                <CardContent className="@container px-0">
                  <WorkersTable
                    kind={kind}
                    label="Deployment"
                    onOpen={setSelectedId}
                    rows={deployments}
                  />
                </CardContent>
              </Card>
            ) : null}
            {unmanaged.length ? (
              <Card>
                <CardHeader>
                  <CardTitle>Workers without a deployment</CardTitle>
                </CardHeader>
                <CardContent className="@container px-0">
                  <WorkersTable
                    kind={kind}
                    label="Worker"
                    onOpen={setSelectedId}
                    rows={unmanaged}
                  />
                </CardContent>
              </Card>
            ) : null}
          </>
        )}
      </CollectionSection>
      <WorkerSheet
        kind={kind}
        onClose={() => setSelectedId(undefined)}
        row={selected}
        storeName={storeName}
      />
    </PageLayout>
  )
}

const statusOrder: Record<WorkerStatus, number> = {
  running: 0,
  idle: 1,
  offline: 2,
}

export function workerRows(workers: WorkspaceWorkers | undefined) {
  if (!workers) return []
  const names = new Set(workers.deployments.map((item) => item.name))
  const rows: WorkerRow[] = [
    ...workers.deployments.map((deployment) => ({
      declaration: deployment,
      deployment,
      id: `deployment:${deployment.name}`,
      name: deployment.name,
      pods: workers.pods.filter((pod) => pod.deployment === deployment.name),
      status: workerStatus(deployment.running > 0, deployment.scales_to_zero),
    })),
    ...workers.pods
      .filter((pod) => !pod.deployment || !names.has(pod.deployment))
      .map((pod) => ({
        declaration: pod,
        id: `pod:${pod.worker_id}`,
        name: pod.worker_id,
        pods: [pod],
        status: workerStatus(pod.live, pod.scales_to_zero === true),
      })),
  ]
  return rows.sort(
    (left, right) =>
      statusOrder[left.status] - statusOrder[right.status] ||
      right.declaration.last_seen_at.localeCompare(
        left.declaration.last_seen_at
      )
  )
}

function WorkersTable({
  kind,
  label,
  onOpen,
  rows,
}: {
  kind: WorkspaceWorkerKind
  label: string
  onOpen: (id: string) => void
  rows: readonly WorkerRow[]
}) {
  return (
    <Table
      aria-label={
        label === "Deployment" ? title : "Workers without a deployment"
      }
    >
      <TableHeader>
        <TableRow>
          <TableHead>{label}</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Last seen</TableHead>
          <TableHead className="hidden @3xl:table-cell">
            {kindCopy[kind].capabilities}
          </TableHead>
          <TableHead className="hidden @xl:table-cell">Version</TableHead>
          <TableHead kind="action">
            <span className="sr-only">Details</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow className="align-top" key={row.id}>
            <TableCell>
              {row.deployment ? (
                <SelectableTextLink
                  className="block max-w-64 truncate font-heading text-label"
                  render={
                    <Link
                      params={{ deployment: row.name }}
                      to="/admin/workers/$deployment"
                    />
                  }
                >
                  {row.name}
                </SelectableTextLink>
              ) : (
                <span
                  className="block max-w-64 truncate font-heading text-label"
                  title={row.name}
                >
                  {row.name}
                </span>
              )}
            </TableCell>
            <TableCell>
              <Badge variant={workerStatusBadges[row.status].variant}>
                {workerStatusBadges[row.status].label}
              </Badge>
            </TableCell>
            <TableCell>
              <TimeSince value={row.declaration.last_seen_at} />
            </TableCell>
            <TableCell className="hidden @3xl:table-cell">
              {kindCopy[kind].capability(row.declaration.capabilities.length)}
            </TableCell>
            <TableCell className="hidden @xl:table-cell">
              {row.declaration.worker_version ?? (
                <span className="text-muted-foreground">Unknown</span>
              )}
            </TableCell>
            <TableCell kind="action">
              {row.deployment ? (
                <Button
                  aria-label={`Open ${row.name}`}
                  render={
                    <Link
                      params={{ deployment: row.name }}
                      to="/admin/workers/$deployment"
                    />
                  }
                  size="icon-sm"
                  variant="ghost"
                >
                  <WorkerDetailsIcon aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  aria-label={`Details for ${row.name}`}
                  onClick={() => onOpen(row.id)}
                  size="icon-sm"
                  variant="ghost"
                >
                  <WorkerDetailsIcon aria-hidden="true" />
                </Button>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function WorkerSheet({
  kind,
  onClose,
  row,
  storeName,
}: {
  kind: WorkspaceWorkerKind
  onClose: () => void
  row: WorkerRow | undefined
  storeName: StoreName
}) {
  const pod = row?.pods[0]
  return (
    <Sheet
      onOpenChange={(open) => (open ? undefined : onClose())}
      open={Boolean(pod)}
    >
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-(--spacing-inspector-width)">
        {row && pod ? (
          <>
            <SheetHeader className="border-b">
              <SheetTitle className="break-all">{pod.worker_id}</SheetTitle>
              <SheetDescription>
                {workerStatusBadges[row.status].label}
              </SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-6 p-4">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-body">
                <Detail label="Last seen">
                  <TimeSince value={pod.last_seen_at} />
                </Detail>
                <Detail
                  label={
                    pod.live ? "Registration expires" : "Registration expired"
                  }
                >
                  {formatZonedLocalDateTime(pod.expires_at)}
                </Detail>
                <Detail label="Registered">
                  {formatZonedLocalDateTime(pod.registered_at)}
                </Detail>
                <Detail label="Version">
                  {pod.worker_version ?? "Unknown"}
                </Detail>
                {kind === "ingestion" ? (
                  <Detail label="crucible-ingestion">
                    {pod.package_version ?? "Unknown"}
                  </Detail>
                ) : null}
                <Detail label="Stores">
                  {pod.store_ids.length
                    ? pod.store_ids.map(storeName).join(", ")
                    : "None"}
                </Detail>
                <Detail label="Buckets">
                  {pod.buckets.length ? pod.buckets.join(", ") : "None"}
                </Detail>
              </dl>
              <section className="flex flex-col gap-3">
                <h3 className="font-heading text-label">
                  {kindCopy[kind].capabilities}
                </h3>
                {pod.capabilities.length ? (
                  <ul className="flex flex-col divide-y rounded-lg border">
                    {pod.capabilities.map((item) => (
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
                    {kindCopy[kind].none}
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
