import {
  TablePending,
  PanelState,
  PanelUpdateError,
} from "@/components/crucible/collection-state"
import { InlineError } from "@/components/crucible/form-error"
import { useEffect, useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { UseQueryResult } from "@tanstack/react-query"
import { lazyNamed } from "@/lib/lazy-named"
import { intentPreloadProps } from "@/lib/intent-preload"

import { Disclosure, DisclosureSummary } from "@/components/crucible/disclosure"
import {
  AddFilesIcon,
  IngestionActionsIcon,
  RequestIngestionIcon,
} from "@/components/crucible/icons"
import { TimeSince } from "@/components/crucible/time-since"
import {
  AUTO_INGESTOR,
  IngestorPicker,
  NO_INGESTORS_AVAILABLE,
  ingestorClassName,
  sharedIngestorChoice,
  useIngestors,
} from "@/features/ingestion/ingestor-picker"
import type { IngestorChoice } from "@/features/ingestion/ingestor-picker"
import { PendingIcon } from "@/components/crucible/pending-icon"
import { ResourceIdentity } from "@/components/crucible/resource-identity"
import { ResourceTypeIcon } from "@/components/crucible/resource-type-icon"
import {
  useUploadsEnabled,
  useWorkspaceScope,
} from "@/components/crucible/workspace-provider"
import { StatusBadge } from "@/components/crucible/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Field,
  FieldContent,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { fixtureScenarioFromScope } from "@/data/crucible/fixture-scenarios"
import { crucibleKeys } from "@/data/crucible/query-keys"
import { requestWorkspaceIngestion } from "@/data/crucible/resources.functions"
import {
  datasetFilesQueryOptions,
  datasetIngestionRequestsQueryOptions,
  resourceQueryOptions,
} from "@/data/crucible/resources.queries"
import {
  HubApiClientError,
  hubErrorMessage,
  unwrapHubResult,
} from "@/data/crucible/result"
import type {
  WorkspaceDatasetFile,
  WorkspaceIngestionRequest,
  WorkspaceIngestionRequestPage,
} from "@/data/crucible/workspace-source"
import { isStoredFile } from "@/data/crucible/workspace-source"
import { FileOpenLink } from "@/features/dataset-files/dataset-files-card"
import { useExitSafeMount } from "@/hooks/use-exit-safe"
import { formatBytes } from "@/lib/format"

import { PostprocessingCard } from "./postprocessing-card"
import { IconButton } from "@/components/ui/icon-button"

const UploadFilesDialog = lazyNamed(
  () => import("@/features/dataset-files/upload-dialog"),
  "UploadFilesDialog"
)

export function DatasetProcessingPage({
  datasetMfid,
}: {
  datasetMfid: string
}) {
  const scope = useWorkspaceScope()
  const resourceResult = useQuery(resourceQueryOptions(scope, datasetMfid))
  const filesResult = useQuery(datasetFilesQueryOptions(scope, datasetMfid))
  const requestsResult = useQuery(
    datasetIngestionRequestsQueryOptions(scope, datasetMfid)
  )

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <IngestionCard
        canEdit={resourceResult.data?.capabilities?.can_edit === true}
        datasetMfid={datasetMfid}
        filesResult={filesResult}
        requestsResult={requestsResult}
      />
      <PostprocessingCard
        canRun={resourceResult.data?.capabilities?.can_edit === true}
        datasetMfid={datasetMfid}
      />
    </div>
  )
}

function IngestionCard({
  canEdit,
  datasetMfid,
  filesResult,
  requestsResult,
}: {
  canEdit: boolean
  datasetMfid: string
  filesResult: UseQueryResult<readonly WorkspaceDatasetFile[]>
  requestsResult: UseQueryResult<WorkspaceIngestionRequestPage>
}) {
  const files = filesResult.data
  const requestPage = requestsResult.data
  const requests = requestPage?.items
  const [dialogFiles, setDialogFiles] = useState<readonly string[]>()
  const [uploadOpen, setUploadOpen] = useState(false)
  const uploadExit = useExitSafeMount(uploadOpen)
  const uploadsEnabled = useUploadsEnabled()
  const uploadAvailable = canEdit && uploadsEnabled
  const storedFiles = files?.filter(isStoredFile) ?? []
  const catalogOnly = (files?.length ?? 0) - storedFiles.length
  const canRequest = canEdit && storedFiles.length > 0
  const retry = () => {
    void filesResult.refetch()
    void requestsResult.refetch()
  }

  return (
    <Card aria-busy={filesResult.isFetching || requestsResult.isFetching}>
      <CardHeader>
        <CardTitle>Ingestion</CardTitle>
        {uploadAvailable || canRequest ? (
          <CardAction className="flex flex-wrap gap-2">
            {uploadAvailable ? (
              <Button
                onClick={() => setUploadOpen(true)}
                {...intentPreloadProps(() => void UploadFilesDialog.preload())}
                size="sm"
                type="button"
                variant="outline"
              >
                <AddFilesIcon aria-hidden="true" data-icon="inline-start" />
                Add files
              </Button>
            ) : null}
            {canRequest ? (
              <Button
                onClick={() =>
                  setDialogFiles(storedFiles.map((file) => file.mfid))
                }
                size="sm"
                type="button"
              >
                <RequestIngestionIcon
                  aria-hidden="true"
                  data-icon="inline-start"
                />
                Request ingestion
              </Button>
            ) : null}
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-4 px-0">
        {filesResult.isPending || requestsResult.isPending ? (
          <TablePending
            columns={[
              { label: "File" },
              { label: "Status" },
              { className: "hidden @3xl:table-cell", label: "Ingestor" },
              { className: "hidden @xl:table-cell", label: "Updated" },
              { kind: "action", label: "File action" },
            ]}
            label="ingestion status"
          />
        ) : files !== undefined && requests !== undefined ? (
          <>
            {filesResult.isError || requestsResult.isError ? (
              <div className="px-(--card-spacing)">
                <PanelUpdateError
                  description={hubErrorMessage(
                    filesResult.error ?? requestsResult.error,
                    "Some ingestion information could not be refreshed."
                  )}
                  retry={retry}
                />
              </div>
            ) : null}
            {storedFiles.length ? (
              <IngestionTable
                canEdit={canEdit}
                files={storedFiles}
                historyComplete={
                  (requestPage?.total ?? requests.length) <= requests.length
                }
                onIngest={(fileMfid) => setDialogFiles([fileMfid])}
                requests={requests}
              />
            ) : (
              <PanelState
                description="Files stored in Crucible can be ingested once they are added to this dataset."
                title="No files to ingest yet"
              />
            )}
            {catalogOnly > 0 ? (
              <p className="px-(--card-spacing) text-supporting text-muted-foreground">
                {catalogOnly === 1
                  ? "1 file is recorded outside Crucible and can't be ingested."
                  : `${catalogOnly} files are recorded outside Crucible and can't be ingested.`}
              </p>
            ) : null}
            {requests.length ? (
              <Disclosure className="border-t px-(--card-spacing) pt-3">
                <DisclosureSummary className="text-label">
                  Request history ({requestPage?.total ?? requests.length})
                </DisclosureSummary>
                <div className="-mx-(--card-spacing) mt-3">
                  <IngestionRequestHistory
                    files={files}
                    requests={requests}
                    total={requestPage?.total ?? requests.length}
                  />
                </div>
              </Disclosure>
            ) : null}
          </>
        ) : (
          <PanelState
            description={hubErrorMessage(
              filesResult.error ?? requestsResult.error,
              "Try again or share the request reference if the problem continues."
            )}
            retry={retry}
            role="alert"
            title="Ingestion information could not be loaded"
          />
        )}
      </CardContent>
      {uploadAvailable && uploadExit.mounted ? (
        <UploadFilesDialog
          datasetMfid={datasetMfid}
          onClose={() => setUploadOpen(false)}
          onClosed={() => uploadExit.onOpenChangeComplete(false)}
          open={uploadOpen}
        />
      ) : null}
      {files?.length ? (
        <IngestionRequestDialog
          datasetMfid={datasetMfid}
          files={files}
          initialMfids={dialogFiles}
          onOpenChange={(open) => {
            if (!open) setDialogFiles(undefined)
          }}
          open={dialogFiles !== undefined}
        />
      ) : null}
    </Card>
  )
}

function IngestionTable({
  canEdit,
  files,
  historyComplete,
  onIngest,
  requests,
}: {
  canEdit: boolean
  files: readonly WorkspaceDatasetFile[]
  historyComplete: boolean
  onIngest: (fileMfid: string) => void
  requests: readonly WorkspaceIngestionRequest[]
}) {
  const scope = useWorkspaceScope()
  const scenario = fixtureScenarioFromScope(scope)
  const latestRequests = useMemo(
    () => latestRequestsByFile(requests),
    [requests]
  )

  return (
    <Table aria-label="Ingestion">
      <TableHeader>
        <TableRow>
          <TableHead>File</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="hidden @3xl:table-cell">Ingestor</TableHead>
          <TableHead className="hidden @xl:table-cell">Updated</TableHead>
          <TableHead kind="action">
            <span className="sr-only">File action</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {files.map((file) => {
          const request = latestRequests.get(file.mfid)
          return (
            <TableRow key={file.mfid}>
              <TableCell className="w-full max-w-0">
                <ResourceIdentity
                  kind="file"
                  name={file.filename}
                  nameContent={<FileOpenLink file={file} scenario={scenario} />}
                  presentation="collection"
                />
              </TableCell>
              <TableCell>
                <IngestionStatusBadge
                  emptyLabel={
                    historyComplete ? "Not ingested" : "No recent status"
                  }
                  status={request?.status}
                />
              </TableCell>
              <TableCell className="hidden truncate @3xl:table-cell">
                {request ? (
                  (request.ingestionClass ?? "Auto-detect")
                ) : (
                  <span className="text-muted-foreground">None</span>
                )}
              </TableCell>
              <TableCell className="hidden @xl:table-cell">
                <RequestChange request={request} />
              </TableCell>
              <TableCell kind="action">
                {canEdit ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <IconButton
                          label={`Actions for ${file.filename}`}
                          size="icon-sm"
                          variant="ghost"
                        />
                      }
                    >
                      <IngestionActionsIcon aria-hidden="true" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => onIngest(file.mfid)}>
                        <RequestIngestionIcon aria-hidden="true" />
                        {request ? "Ingest again" : "Ingest"}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

function RequestChange({
  request,
}: {
  request: WorkspaceIngestionRequest | undefined
}) {
  const value = request?.timeCompleted ?? request?.timeCreated
  return value ? (
    <TimeSince value={value} />
  ) : (
    <span className="text-muted-foreground">None</span>
  )
}

function IngestionRequestHistory({
  files,
  requests,
  total,
}: {
  files: readonly WorkspaceDatasetFile[]
  requests: readonly WorkspaceIngestionRequest[]
  total: number
}) {
  const names = new Map(files.map((file) => [file.mfid, file.filename]))
  return (
    <div className="flex flex-col gap-2">
      <Table aria-label="Ingestion request history">
        <TableHeader>
          <TableRow>
            <TableHead>File</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="hidden @3xl:table-cell">Ingestor</TableHead>
            <TableHead className="hidden @xl:table-cell">Requested</TableHead>
            <TableHead className="hidden @3xl:table-cell">Finished</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {requests.map((request, index) => (
            <TableRow
              key={request.id ?? `${request.fileMfid ?? "request"}-${index}`}
            >
              <TableCell className="w-full max-w-0 truncate">
                {(request.fileMfid && names.get(request.fileMfid)) ?? (
                  <span className="text-muted-foreground">Removed file</span>
                )}
              </TableCell>
              <TableCell>
                <IngestionStatusBadge status={request.status} />
              </TableCell>
              <TableCell
                className="hidden truncate @3xl:table-cell"
                title={
                  request.ingestionGitHash
                    ? `Ingestor version ${request.ingestionGitHash}`
                    : undefined
                }
              >
                {request.ingestionClass ?? "Auto-detect"}
              </TableCell>
              <TableCell className="hidden @xl:table-cell">
                {request.timeCreated ? (
                  <TimeSince value={request.timeCreated} />
                ) : null}
              </TableCell>
              <TableCell className="hidden @3xl:table-cell">
                {request.timeCompleted ? (
                  <TimeSince value={request.timeCompleted} />
                ) : null}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {total > requests.length ? (
        <p className="px-(--card-spacing) text-supporting text-muted-foreground">
          Showing the {requests.length} most recent of {total} requests
        </p>
      ) : null}
    </div>
  )
}

function IngestionRequestDialog({
  datasetMfid,
  files,
  initialMfids,
  onOpenChange,
  open,
}: {
  datasetMfid: string
  files: readonly WorkspaceDatasetFile[]
  initialMfids?: readonly string[]
  onOpenChange: (open: boolean) => void
  open: boolean
}) {
  const scope = useWorkspaceScope()
  const queryClient = useQueryClient()
  const scenario = fixtureScenarioFromScope(scope)
  const eligibleFiles = useMemo(() => files.filter(isStoredFile), [files])
  const eligibleMfids = useMemo(
    () => eligibleFiles.map((file) => file.mfid),
    [eligibleFiles]
  )
  const [selectedMfids, setSelectedMfids] = useState<readonly string[]>([])
  const [choices, setChoices] = useState<
    Readonly<Record<string, IngestorChoice>>
  >({})
  const [error, setError] = useState<string>()
  const ingestorsResult = useIngestors(open)
  const ingestors = ingestorsResult.data ?? []
  const choiceFor = (fileMfid: string) => choices[fileMfid] ?? AUTO_INGESTOR
  const mutation = useMutation({
    mutationFn: async (fileMfids: readonly string[]) => {
      const results = await Promise.allSettled(
        fileMfids.map(async (fileMfid) => {
          const ingestionClass = ingestorClassName(choiceFor(fileMfid))
          return unwrapHubResult(
            await requestWorkspaceIngestion({
              data: {
                fileMfid,
                ...(ingestionClass ? { ingestionClass } : {}),
                scenario,
              },
            })
          )
        })
      )
      return results.map((result, index) => ({
        fileMfid: fileMfids[index]!,
        result,
      }))
    },
  })

  useEffect(() => {
    if (!open) return
    setSelectedMfids(
      initialMfids?.filter((mfid) => eligibleMfids.includes(mfid)) ??
        eligibleMfids
    )
    setChoices({})
    setError(undefined)
  }, [eligibleMfids, initialMfids, open])

  function updateOpen(nextOpen: boolean) {
    if (mutation.isPending) return
    onOpenChange(nextOpen)
  }

  function toggleFile(fileMfid: string, checked: boolean) {
    setSelectedMfids((current) =>
      checked
        ? [...new Set([...current, fileMfid])]
        : current.filter((candidate) => candidate !== fileMfid)
    )
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedMfids.length) {
      setError("Select at least one file.")
      return
    }
    setError(undefined)
    const outcomes = await mutation.mutateAsync(selectedMfids)
    const failures = outcomes.filter(
      (outcome) => outcome.result.status === "rejected"
    )
    await queryClient.invalidateQueries({
      exact: true,
      queryKey: crucibleKeys.datasetIngestionRequests(scope, datasetMfid),
    })
    const firstFailure = failures[0]?.result
    if (!firstFailure) {
      onOpenChange(false)
      return
    }
    setSelectedMfids(failures.map((failure) => failure.fileMfid))
    setError(
      firstFailure.status === "rejected" &&
        firstFailure.reason instanceof HubApiClientError
        ? firstFailure.reason.details.conflictCode ===
          "storage_location_invalid"
          ? `The stored copy of this file is not in a valid location, so it cannot be ingested. Reference: ${firstFailure.reason.details.correlationId}`
          : firstFailure.reason.message
        : `Ingestion could not be requested for ${failures.length} file${failures.length === 1 ? "" : "s"}.`
    )
  }

  const selectedFiles = eligibleFiles.filter((file) =>
    selectedMfids.includes(file.mfid)
  )
  const allSelected =
    eligibleMfids.length > 0 &&
    eligibleMfids.every((fileMfid) => selectedMfids.includes(fileMfid))

  return (
    <Dialog onOpenChange={updateOpen} open={open}>
      <DialogContent
        className="sm:max-w-lg"
        showCloseButton={!mutation.isPending}
      >
        <form className="flex min-h-0 flex-col gap-4" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>Request ingestion</DialogTitle>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="ingestion-ingestor">Ingestor</FieldLabel>
              <IngestorPicker
                allowNone={false}
                className="w-full"
                disabled={mutation.isPending}
                filenames={selectedFiles.map((file) => file.filename)}
                id="ingestion-ingestor"
                ingestors={ingestors}
                label="Ingestor"
                onChange={(choice) =>
                  setChoices(
                    Object.fromEntries(
                      eligibleMfids.map((fileMfid) => [fileMfid, choice])
                    )
                  )
                }
                value={sharedIngestorChoice(
                  selectedMfids.map((fileMfid) => choiceFor(fileMfid))
                )}
              />
              {ingestorsResult.isError ? (
                <p className="text-supporting text-muted-foreground">
                  Ingestors could not be loaded; only Auto-detect is available.
                </p>
              ) : ingestorsResult.isSuccess && ingestors.length === 0 ? (
                <p className="text-supporting text-muted-foreground">
                  {NO_INGESTORS_AVAILABLE}
                </p>
              ) : null}
            </Field>
            <FieldSet>
              <FieldLegend>Files</FieldLegend>
              <Field orientation="horizontal">
                <Checkbox
                  checked={allSelected}
                  disabled={mutation.isPending}
                  id="ingestion-select-all"
                  onCheckedChange={(checked) =>
                    setSelectedMfids(checked ? eligibleMfids : [])
                  }
                />
                <FieldLabel htmlFor="ingestion-select-all">
                  Select all
                </FieldLabel>
              </Field>
              <div className="max-h-64 overflow-y-auto overscroll-contain pr-1">
                <FieldGroup data-slot="checkbox-group">
                  {eligibleFiles.map((file) => {
                    const id = `ingestion-file-${file.mfid}`
                    return (
                      <Field
                        data-disabled={mutation.isPending}
                        key={file.mfid}
                        orientation="horizontal"
                      >
                        <Checkbox
                          checked={selectedMfids.includes(file.mfid)}
                          disabled={mutation.isPending}
                          id={id}
                          onCheckedChange={(checked) =>
                            toggleFile(file.mfid, checked)
                          }
                        />
                        <FieldLabel htmlFor={id}>
                          <span className="flex min-w-0 items-start gap-2">
                            <ResourceTypeIcon
                              className="mt-0.5 shrink-0"
                              type="file"
                            />
                            <FieldContent>
                              <FieldTitle>{file.filename}</FieldTitle>
                              <span className="text-supporting text-muted-foreground">
                                {formatBytes(file.size)}
                              </span>
                            </FieldContent>
                          </span>
                        </FieldLabel>
                        {
                          <IngestorPicker
                            allowNone={false}
                            className="max-w-40 shrink-0"
                            disabled={mutation.isPending}
                            filenames={[file.filename]}
                            ingestors={ingestors}
                            label={`Ingestor for ${file.filename}`}
                            onChange={(choice) =>
                              setChoices((current) => ({
                                ...current,
                                [file.mfid]: choice,
                              }))
                            }
                            presentation="inline"
                            value={choiceFor(file.mfid)}
                          />
                        }
                      </Field>
                    )
                  })}
                </FieldGroup>
              </div>
            </FieldSet>
          </FieldGroup>
          {error ? <InlineError>{error}</InlineError> : null}
          <DialogFooter>
            <Button
              pending={mutation.isPending}
              onClick={() => updateOpen(false)}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
            <Button
              disabled={!selectedMfids.length}
              pending={mutation.isPending}
              type="submit"
            >
              {mutation.isPending ? (
                <>
                  <PendingIcon data-icon="inline-start" />
                  Requesting ingestion
                </>
              ) : (
                "Request ingestion"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function latestRequestsByFile(requests: readonly WorkspaceIngestionRequest[]) {
  const latest = new Map<string, WorkspaceIngestionRequest>()
  for (const request of requests) {
    if (request.fileMfid && !latest.has(request.fileMfid)) {
      latest.set(request.fileMfid, request)
    }
  }
  return latest
}

function IngestionStatusBadge({
  emptyLabel = "Not ingested",
  status,
}: {
  emptyLabel?: string
  status?: string | null
}) {
  return status?.trim() ? (
    <StatusBadge domain="ingestion" status={status} />
  ) : (
    <Badge variant="outline">{emptyLabel}</Badge>
  )
}
