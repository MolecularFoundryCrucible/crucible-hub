import { useState } from "react"
import {
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query"
import { Link, getRouteApi, useNavigate } from "@tanstack/react-router"

import { ActivityTime } from "@/components/crucible/activity-time"
import { AdministrationUnavailable } from "@/components/crucible/administrator-view-required"
import { PanelState } from "@/components/crucible/collection-state"
import { ConfirmationDialog } from "@/components/crucible/confirmation-dialog"
import { LocalDateTime } from "@/components/crucible/local-date-time"
import { ManagementAction } from "@/components/crucible/management-action"
import { notifySuccess } from "@/components/crucible/notifications"
import {
  PageHeader,
  PageHeaderSkeleton,
} from "@/components/crucible/page-header"
import { PageLayout } from "@/components/crucible/page-layout"
import { RefreshButton } from "@/components/crucible/refresh-button"
import { SummaryFieldItem } from "@/components/crucible/summary-field-icon"
import { TimeSince } from "@/components/crucible/time-since"
import {
  useAdministrationScope,
  useWorkspacePrivilegeMode,
  useWorkspaceScope,
} from "@/components/crucible/workspace-provider"
import { Badge } from "@/components/ui/badge"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
import { fixtureScenarioFromScope } from "@/data/crucible/fixture-scenarios"
import { pipelinesQueryOptions } from "@/data/crucible/postprocessing.queries"
import type { IdentityScope } from "@/data/crucible/query-keys"
import { crucibleKeys } from "@/data/crucible/query-keys"
import { storesQueryOptions } from "@/data/crucible/resources.queries"
import { hubErrorMessage, unwrapHubResult } from "@/data/crucible/result"
import { removeWorkspaceWorkerDeploymentFn } from "@/data/crucible/workers.functions"
import { workerDeploymentQueryOptions } from "@/data/crucible/workers.queries"
import type {
  WorkspaceWorker,
  WorkspaceWorkerDeployment,
  WorkspaceWorkerKind,
} from "@/data/crucible/workspace-source"

import {
  kindCopy,
  workerKind,
  workerStatus,
  workerStatusBadges,
} from "./worker-kind"

const route = getRouteApi("/_app/admin/workers/$deployment")

export function WorkerDeploymentPage() {
  const { deployment: name } = route.useParams()
  const scope = useWorkspaceScope()
  const administrationScope = useAdministrationScope()
  const privilegeMode = useWorkspacePrivilegeMode()
  const { data: account } = useSuspenseQuery(accountQueryOptions(scope))
  const allowed = canOpenPlatformAdministration(account, privilegeMode)
  const detail = useQuery({
    ...workerDeploymentQueryOptions(administrationScope, name),
    enabled: allowed,
  })

  if (!allowed) {
    return (
      <AdministrationUnavailable
        account={account}
        description="Turn on administrator view to see this worker deployment."
        title="Worker deployment"
      />
    )
  }

  return (
    <PageLayout>
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link to="/admin/workers" />}>
              Workers
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      {detail.isPending ? (
        <PageHeaderSkeleton label="Loading worker deployment" />
      ) : detail.isError ? (
        <PanelState
          retry={() => void detail.refetch()}
          role="alert"
          title="The worker deployment could not be loaded"
        />
      ) : !detail.data ? (
        <Card className="mx-auto mt-16 max-w-state">
          <CardHeader>
            <CardTitle>Worker deployment not found</CardTitle>
            <CardDescription>
              No worker deployment is called {name}.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <DeploymentDetail
          deployment={detail.data.deployment}
          onRefresh={() => void detail.refetch()}
          pods={detail.data.pods}
          refreshing={detail.isFetching}
          scope={administrationScope}
        />
      )}
    </PageLayout>
  )
}

function DeploymentDetail({
  deployment,
  onRefresh,
  pods,
  refreshing,
  scope,
}: {
  deployment: WorkspaceWorkerDeployment
  onRefresh: () => void
  pods: readonly WorkspaceWorker[]
  refreshing: boolean
  scope: IdentityScope
}) {
  const kind = workerKind(deployment.kind)
  const status = workerStatus(deployment.running > 0, deployment.scales_to_zero)
  return (
    <>
      <PageHeader
        actions={
          <RefreshButton
            label="Refresh deployment"
            onClick={onRefresh}
            refreshing={refreshing}
          />
        }
        eyebrow={`${kindCopy[kind].label} deployment`}
        title={deployment.name}
      />
      <DeploymentSummary deployment={deployment} kind={kind} status={status} />
      <DeploymentCapabilities deployment={deployment} kind={kind} />
      <DeploymentPods pods={pods} />
      <RemoveDeployment deployment={deployment} kind={kind} scope={scope} />
    </>
  )
}

function DeploymentSummary({
  deployment,
  kind,
  status,
}: {
  deployment: WorkspaceWorkerDeployment
  kind: WorkspaceWorkerKind
  status: ReturnType<typeof workerStatus>
}) {
  const scope = useWorkspaceScope()
  const stores = useQuery(storesQueryOptions(scope))
  const storeName = (id: string) =>
    stores.data?.find((store) => store.id === id)?.display_name ?? id
  return (
    <Card>
      <CardHeader>
        <CardTitle>Summary</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-2 gap-4 @3xl:grid-cols-3">
          <SummaryFieldItem label="Status">
            <Badge variant={workerStatusBadges[status].variant}>
              {deployment.running > 1
                ? `${deployment.running} running`
                : workerStatusBadges[status].label}
            </Badge>
          </SummaryFieldItem>
          <SummaryFieldItem label="Scales to zero">
            {deployment.scales_to_zero ? "Yes" : "No"}
          </SummaryFieldItem>
          <SummaryFieldItem label="Last seen">
            <ActivityTime fallback="Never" value={deployment.last_seen_at} />
          </SummaryFieldItem>
          <SummaryFieldItem label="Declared">
            <LocalDateTime fallback="Unknown" value={deployment.declared_at} />
          </SummaryFieldItem>
          <SummaryFieldItem label="Worker version">
            {deployment.worker_version ?? "Unknown"}
          </SummaryFieldItem>
          {kind === "ingestion" ? (
            <SummaryFieldItem label="crucible-ingestion">
              {deployment.package_version ?? "Unknown"}
            </SummaryFieldItem>
          ) : null}
          <SummaryFieldItem label="Stores">
            {deployment.store_ids.length
              ? deployment.store_ids.map(storeName).join(", ")
              : "None"}
          </SummaryFieldItem>
          <SummaryFieldItem label="Buckets">
            {deployment.buckets.length ? deployment.buckets.join(", ") : "None"}
          </SummaryFieldItem>
        </dl>
      </CardContent>
    </Card>
  )
}

function DeploymentCapabilities({
  deployment,
  kind,
}: {
  deployment: WorkspaceWorkerDeployment
  kind: WorkspaceWorkerKind
}) {
  const scope = useWorkspaceScope()
  const pipelines = useQuery({
    ...pipelinesQueryOptions(scope),
    enabled: kind === "postprocessing",
  })
  const parameters = (name: string) => {
    const schema = pipelines.data?.find((item) => item.name === name)
      ?.parameters_schema.properties
    return schema && typeof schema === "object" ? Object.keys(schema) : []
  }
  const capabilities = deployment.capabilities
  return (
    <Card>
      <CardHeader>
        <CardTitle>{kindCopy[kind].capabilities}</CardTitle>
      </CardHeader>
      <CardContent className={capabilities.length ? "px-0" : undefined}>
        {capabilities.length ? (
          <Table aria-label={kindCopy[kind].capabilities}>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-(--card-spacing)">Name</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="pr-(--card-spacing)">
                  {kind === "ingestion" ? "File types" : "Parameters"}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {capabilities.map((item) => (
                <TableRow className="align-top" key={item.name}>
                  <TableCell className="pl-(--card-spacing) font-heading text-label">
                    {item.name}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    {item.description ?? (
                      <span className="text-muted-foreground">None</span>
                    )}
                  </TableCell>
                  <TableCell className="pr-(--card-spacing) whitespace-normal">
                    {kind === "ingestion" ? (
                      <span className="flex flex-wrap gap-1">
                        {item.file_extensions?.map((extension) => (
                          <Badge key={extension} variant="outline">
                            {extension}
                          </Badge>
                        ))}
                      </span>
                    ) : (
                      parameters(item.name).join(", ") || (
                        <span className="text-muted-foreground">None</span>
                      )
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <PanelState title={kindCopy[kind].none} />
        )}
      </CardContent>
    </Card>
  )
}

function DeploymentPods({ pods }: { pods: readonly WorkspaceWorker[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Pods</CardTitle>
      </CardHeader>
      <CardContent className={pods.length ? "px-0" : undefined}>
        {pods.length ? (
          <Table aria-label="Pods">
            <TableHeader>
              <TableRow>
                <TableHead className="pl-(--card-spacing)">Pod</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Registered</TableHead>
                <TableHead className="pr-(--card-spacing)">Last seen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pods.map((pod) => (
                <TableRow key={pod.worker_id}>
                  <TableCell className="pl-(--card-spacing)">
                    <span
                      className="block max-w-64 truncate"
                      title={pod.worker_id}
                    >
                      {pod.worker_id}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={pod.live ? "success" : "outline"}>
                      {pod.live ? "Live" : "Offline"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <TimeSince value={pod.registered_at} />
                  </TableCell>
                  <TableCell className="pr-(--card-spacing)">
                    <TimeSince value={pod.last_seen_at} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <PanelState title="No pods in the last day" />
        )}
      </CardContent>
    </Card>
  )
}

function RemoveDeployment({
  deployment,
  kind,
  scope,
}: {
  deployment: WorkspaceWorkerDeployment
  kind: WorkspaceWorkerKind
  scope: IdentityScope
}) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string>()
  const mutation = useMutation({
    mutationFn: async () =>
      unwrapHubResult(
        await removeWorkspaceWorkerDeploymentFn({
          data: {
            name: deployment.name,
            scenario: fixtureScenarioFromScope(scope),
          },
        })
      ),
  })
  const running = deployment.running > 0

  async function remove() {
    setError(undefined)
    try {
      const removal = await mutation.mutateAsync()
      const failed = (removal.retired ?? []).reduce(
        (total, item) => total + item.failed,
        0
      )
      queryClient.removeQueries({
        queryKey: crucibleKeys.workerDeployment(scope, deployment.name),
      })
      void queryClient.invalidateQueries({
        queryKey: crucibleKeys.workersAll(scope),
      })
      notifySuccess(
        `Removed ${deployment.name}`,
        failed ? kindCopy[kind].retired(failed) : undefined
      )
      setOpen(false)
      void navigate({
        search: kind === "postprocessing" ? { kind } : {},
        to: "/admin/workers",
      })
    } catch (cause) {
      setError(
        hubErrorMessage(cause, "The worker deployment could not be removed.")
      )
    }
  }

  return (
    <>
      <ManagementAction
        action={
          <Button
            disabled={running}
            onClick={() => {
              setError(undefined)
              setOpen(true)
            }}
            type="button"
            variant="destructive"
          >
            Remove deployment
          </Button>
        }
        description={
          running
            ? "Stop its workers before removing it."
            : `Its ${kindCopy[kind].capabilities.toLowerCase()} stop being offered unless another deployment declares them.`
        }
        title="Remove deployment"
      />
      <ConfirmationDialog
        confirmLabel="Remove deployment"
        description={`${kindCopy[kind].capabilities} that only ${deployment.name} declares are retired, and work still waiting for them fails.`}
        error={error}
        kind="alert"
        onConfirm={() => void remove()}
        onOpenChange={setOpen}
        open={open}
        pending={mutation.isPending}
        pendingLabel="Removing deployment"
        title={`Remove ${deployment.name}?`}
        variant="destructive"
      />
    </>
  )
}
