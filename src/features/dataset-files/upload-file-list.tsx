import { InlineError } from "@/components/crucible/form-error"
import { useEnteringClassName } from "@/hooks/use-entering-keys"
import { memo, useCallback, useId, useRef, useState } from "react"

import {
  AddFilesIcon,
  AddFolderIcon,
  ClearFinishedUploadsIcon,
  CloseIcon,
  DropFilesIcon,
  KeepExistingFileIcon,
  RenameUploadIcon,
  ReplaceFileIcon,
  RetryIngestionIcon,
  WarningIcon,
  UploadCompleteIcon,
  UploadFailureIcon,
} from "@/components/crucible/icons"
import { MfidText } from "@/components/crucible/mfid-text"
import { PendingIcon } from "@/components/crucible/pending-icon"
import { ResourceTypeIcon } from "@/components/crucible/resource-type-icon"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { IconButton } from "@/components/ui/icon-button"
import { TruncatedText } from "@/components/ui/truncation-tooltip"
import { Input } from "@/components/ui/input"
import {
  IngestorPicker,
  NO_INGESTORS_AVAILABLE,
  ingestorChoiceLabel,
  sharedIngestorChoice,
  useIngestors,
} from "@/features/ingestion/ingestor-picker"
import type { IngestorChoice } from "@/features/ingestion/ingestor-picker"
import type { WorkspaceIngestor } from "@/data/crucible/workspace-source"
import { formatBytes } from "@/lib/format"
import { formatDuration } from "@/lib/transfer-rate"
import type { TransferEstimate } from "@/lib/transfer-rate"
import { cn } from "@/lib/utils"

import {
  EXISTING_FILE_ISSUE,
  uploadItemIssues,
  uploadReplaceTarget,
} from "./upload-batch"
import type {
  UploadBatch,
  UploadBatchProgress,
  UploadItem,
  UploadReplaceTarget,
  UploadSource,
} from "./upload-batch"

const EMPTY_INGESTORS: readonly WorkspaceIngestor[] = []

function defaultStoreNotice(storeIds: readonly string[]) {
  const names = storeIds.map((id) => `"${id}"`).join(" and ")
  return storeIds.length === 1
    ? `The default store ${names} of this dataset's project or instrument is not configured on this server, so files went to the next default store. A manager can choose another on the project's or instrument's Manage tab.`
    : `The default stores ${names} of this dataset's project and instrument are not configured on this server, so files went to the server's default store. A manager can choose others on their Manage tabs.`
}

function readFileEntry(entry: FileSystemFileEntry) {
  return new Promise<File>((resolve, reject) => entry.file(resolve, reject))
}

function readDirectoryBatch(reader: FileSystemDirectoryReader) {
  return new Promise<FileSystemEntry[]>((resolve, reject) =>
    reader.readEntries(resolve, reject)
  )
}

async function sourcesFromEntry(
  entry: FileSystemEntry
): Promise<UploadSource[]> {
  const path = entry.fullPath.replace(/^\/+/, "")
  if (entry.isFile) {
    return [{ file: await readFileEntry(entry as FileSystemFileEntry), path }]
  }
  if (!entry.isDirectory) return []
  const reader = (entry as FileSystemDirectoryEntry).createReader()
  const sources: UploadSource[] = []
  for (;;) {
    const batch = await readDirectoryBatch(reader)
    if (!batch.length) return sources
    for (const child of batch) sources.push(...(await sourcesFromEntry(child)))
  }
}

async function sourcesFromDataTransfer(
  dataTransfer: DataTransfer
): Promise<UploadSource[]> {
  const entries = Array.from(dataTransfer.items)
    .filter((item) => item.kind === "file")
    .map((item) => item.webkitGetAsEntry())
  const files = Array.from(dataTransfer.files)
  if (!entries.some((entry) => entry?.isDirectory)) {
    return files.map((file) => ({ file, path: file.name }))
  }
  const sources: UploadSource[] = []
  for (const entry of entries) {
    if (entry) sources.push(...(await sourcesFromEntry(entry)))
  }
  return sources
}

function sourcesFromInput(files: FileList | null): UploadSource[] {
  return Array.from(files ?? []).map((file) => ({
    file,
    path: file.webkitRelativePath || file.name,
  }))
}

export function UploadDropZone({
  compact = false,
  disabled,
  onAdd,
}: {
  compact?: boolean
  disabled: boolean
  onAdd: (sources: UploadSource[]) => void
}) {
  const filesInput = useRef<HTMLInputElement>(null)
  const folderInput = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)
  const [dragging, setDragging] = useState(false)
  const [unreadable, setUnreadable] = useState(false)

  function acceptsDrag(event: React.DragEvent) {
    return !disabled && event.dataTransfer.types.includes("Files")
  }

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-lg border border-dashed border-border transition-colors",
        compact
          ? "flex-row flex-wrap justify-between px-4 py-2"
          : "flex-col justify-center px-6 py-8 text-center",
        dragging && "border-primary bg-primary/5",
        disabled && "opacity-60"
      )}
      data-dragging={dragging || undefined}
      onDragEnter={(event) => {
        if (!acceptsDrag(event)) return
        event.preventDefault()
        dragDepth.current += 1
        setDragging(true)
      }}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1)
        if (dragDepth.current === 0) setDragging(false)
      }}
      onDragOver={(event) => {
        if (!acceptsDrag(event)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = "copy"
      }}
      onDrop={(event) => {
        event.preventDefault()
        dragDepth.current = 0
        setDragging(false)
        if (disabled) return
        setUnreadable(false)
        void sourcesFromDataTransfer(event.dataTransfer).then(
          (sources) => {
            if (sources.length) onAdd(sources)
          },
          () => setUnreadable(true)
        )
      }}
    >
      {compact ? null : (
        <DropFilesIcon
          aria-hidden="true"
          className="size-6 text-muted-foreground"
        />
      )}
      <p className="text-body text-muted-foreground">
        {compact
          ? "Drag more files or folders here, or"
          : "Drag files or folders here, or"}
      </p>
      {unreadable ? (
        <InlineError role="alert">
          The dropped items could not be read. Choose them with the buttons.
        </InlineError>
      ) : null}
      <div className="flex flex-wrap justify-center gap-2">
        <Button
          disabled={disabled}
          onClick={() => filesInput.current?.click()}
          size="sm"
          type="button"
          variant="outline"
        >
          <AddFilesIcon aria-hidden="true" data-icon="inline-start" />
          Choose files
        </Button>
        <Button
          disabled={disabled}
          onClick={() => folderInput.current?.click()}
          size="sm"
          type="button"
          variant="outline"
        >
          <AddFolderIcon aria-hidden="true" data-icon="inline-start" />
          Choose folder
        </Button>
      </div>
      <input
        aria-label="Files to upload"
        disabled={disabled}
        hidden
        multiple
        onChange={(event) => {
          const sources = sourcesFromInput(event.target.files)
          if (sources.length) onAdd(sources)
          event.target.value = ""
        }}
        ref={filesInput}
        type="file"
      />
      <input
        aria-label="Folder to upload"
        disabled={disabled}
        hidden
        onChange={(event) => {
          const sources = sourcesFromInput(event.target.files)
          if (sources.length) onAdd(sources)
          event.target.value = ""
        }}
        ref={(element) => {
          folderInput.current = element
          element?.setAttribute("webkitdirectory", "")
        }}
        type="file"
      />
    </div>
  )
}

function TransferProgress({
  detail,
  label,
  max,
  value,
}: {
  detail?: string
  label: string
  max: number
  value: number
}) {
  return (
    <div className="flex items-center gap-3">
      <progress
        aria-label={label}
        className="h-1.5 min-w-0 flex-1 appearance-none overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
        max={Math.max(max, 1)}
        value={value}
      />
      <span className="shrink-0 text-right text-supporting whitespace-nowrap text-muted-foreground tabular-nums sm:w-44">
        {detail ?? ""}
      </span>
    </div>
  )
}

function estimateText(estimate?: TransferEstimate) {
  if (!estimate) return undefined
  const rate = `${formatBytes(Math.round(estimate.bytesPerSecond))}/s`
  return estimate.secondsRemaining === undefined
    ? rate
    : `${rate} · ${formatDuration(estimate.secondsRemaining)} left`
}

function BatchProgress({ progress }: { progress: UploadBatchProgress }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-label">
          Uploaded {progress.completedFiles} of {progress.totalFiles}{" "}
          {progress.totalFiles === 1 ? "file" : "files"}
        </p>
        <p className="text-supporting text-muted-foreground tabular-nums">
          {formatBytes(progress.uploadedBytes)} of{" "}
          {formatBytes(progress.totalBytes)}
        </p>
      </div>
      <TransferProgress
        detail={estimateText(progress.estimate)}
        label="Overall upload progress"
        max={progress.totalBytes}
        value={progress.uploadedBytes}
      />
    </div>
  )
}

export function UploadFileList({
  batch,
  datasetMfid,
}: {
  batch: UploadBatch
  datasetMfid?: string
}) {
  const allIngestorId = useId()
  const [renaming, setRenaming] = useState<string>()
  const ingestorsResult = useIngestors(
    batch.ingestionEnabled && batch.items.length > 0
  )
  const ingestors = ingestorsResult.data ?? EMPTY_INGESTORS
  const handleRenameChange = useCallback((id: string, editing: boolean) => {
    setRenaming((current) =>
      editing ? id : current === id ? undefined : current
    )
  }, [])
  const pendingItems = batch.items.filter(
    (item) => item.state.status !== "done"
  )
  const sharedIngestor = sharedIngestorChoice(
    pendingItems.map((item) => item.ingestor)
  )
  const pendingFilenames = pendingItems.map((item) => item.filename)
  const finished = batch.items.length - pendingItems.length
  const enteringClassName = useEnteringClassName(
    batch.items.map((item) => item.id)
  )

  if (!batch.items.length) return null

  return (
    <div className="flex min-h-0 flex-col gap-3">
      {batch.progress ? (
        <BatchProgress progress={batch.progress} />
      ) : (
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-supporting text-muted-foreground tabular-nums">
            {batch.items.length} {batch.items.length === 1 ? "file" : "files"}
            {" · "}
            {formatBytes(batch.totalBytes)}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {batch.ingestionEnabled && pendingItems.length > 0 ? (
              <>
                <label
                  className="text-supporting text-muted-foreground"
                  htmlFor={allIngestorId}
                >
                  Ingestor for all
                </label>
                <IngestorPicker
                  className="w-44"
                  filenames={pendingFilenames}
                  id={allIngestorId}
                  ingestors={ingestors}
                  label="Ingestor for all"
                  onChange={batch.setIngestorForAll}
                  value={sharedIngestor}
                />
              </>
            ) : null}
            {finished ? (
              <Button
                onClick={batch.clearFinished}
                size="sm"
                type="button"
                variant="ghost"
              >
                <ClearFinishedUploadsIcon
                  aria-hidden="true"
                  data-icon="inline-start"
                />
                Clear uploaded
              </Button>
            ) : null}
          </div>
        </div>
      )}
      {batch.unavailableDefaultStores.length ? (
        <Alert role="status" variant="warning">
          <WarningIcon aria-hidden="true" />
          <AlertDescription>
            {defaultStoreNotice(batch.unavailableDefaultStores)}
          </AlertDescription>
        </Alert>
      ) : null}
      {batch.ingestionEnabled &&
      pendingItems.length > 0 &&
      ingestorsResult.isSuccess &&
      ingestors.length === 0 ? (
        <p className="text-supporting text-muted-foreground">
          {NO_INGESTORS_AVAILABLE}
        </p>
      ) : null}
      <ul
        aria-label="Selected files"
        className="flex max-h-96 min-h-0 flex-col divide-y overflow-y-auto overscroll-contain rounded-lg border"
      >
        {batch.items.map((item) => (
          <UploadFileRow
            className={enteringClassName(item.id)}
            ingestors={ingestors}
            datasetMfid={datasetMfid}
            ingestionEnabled={batch.ingestionEnabled}
            issues={uploadItemIssues(
              item,
              batch.items,
              batch.existingFiles,
              batch.filenameCounts
            )}
            item={item}
            key={item.id}
            onCancelReplace={batch.cancelReplace}
            onConfirmReplace={batch.confirmReplace}
            onRemove={batch.remove}
            onRename={batch.rename}
            onRenameChange={handleRenameChange}
            onRetryIngestion={batch.retryIngestion}
            onSetIngestor={batch.setIngestor}
            renaming={renaming === item.id}
            replaceTarget={uploadReplaceTarget(item, batch.existingFiles)}
            uploading={batch.uploading}
          />
        ))}
      </ul>
    </div>
  )
}

function RowIcon({ item, invalid }: { item: UploadItem; invalid: boolean }) {
  const { status } = item.state
  if (status === "active") return <PendingIcon aria-hidden="true" />
  if (status === "done") {
    return (
      <UploadCompleteIcon aria-hidden="true" className="size-4 text-success" />
    )
  }
  if (status === "error" || invalid) {
    return (
      <UploadFailureIcon
        aria-hidden="true"
        className="size-4 text-destructive"
      />
    )
  }
  return <ResourceTypeIcon type="file" />
}

const UploadFileRow = memo(function UploadFileRowItem({
  ingestors,
  datasetMfid,
  ingestionEnabled,
  issues,
  className,
  item,
  onCancelReplace,
  onConfirmReplace,
  onRemove,
  onRename,
  onRenameChange,
  onRetryIngestion,
  onSetIngestor,
  renaming,
  replaceTarget,
  uploading,
}: {
  className?: string
  datasetMfid?: string
  ingestionEnabled: boolean
  ingestors: readonly WorkspaceIngestor[]
  issues: readonly string[]
  item: UploadItem
  onCancelReplace: (id: string) => void
  onConfirmReplace: (id: string, target: UploadReplaceTarget) => void
  onRemove: (id: string) => void
  onRename: (id: string, filename: string) => void
  onRenameChange: (id: string, editing: boolean) => void
  onRetryIngestion: (datasetMfid: string, id: string) => Promise<void>
  onSetIngestor: (id: string, ingestor: IngestorChoice) => void
  renaming: boolean
  replaceTarget?: UploadReplaceTarget
  uploading: boolean
}) {
  const { state } = item
  const size = item.file.size
  const done = state.status === "done"
  const locked = uploading || done
  const editing = !locked && (renaming || issues.length > 0)

  return (
    <li className={cn("flex items-start gap-3 px-3 py-2.5", className)}>
      <span className="flex h-8 w-5 shrink-0 items-center justify-center">
        <RowIcon invalid={issues.length > 0} item={item} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-h-8 flex-wrap items-center gap-2">
          <div className="flex min-w-0 flex-1 basis-36 items-center gap-1.5">
            {editing ? (
              <Input
                aria-invalid={issues.length > 0 || undefined}
                aria-label={`File name for ${item.file.name}`}
                autoFocus={renaming}
                className="min-w-0 flex-1"
                maxLength={1024}
                onBlur={() => onRenameChange(item.id, false)}
                onFocus={() => onRenameChange(item.id, true)}
                onChange={(event) => onRename(item.id, event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === "Escape") {
                    onRenameChange(item.id, false)
                  }
                }}
                value={item.filename}
              />
            ) : (
              <TruncatedText className="truncate font-heading text-label">
                {item.filename}
              </TruncatedText>
            )}
            {!locked && !editing ? (
              <IconButton
                label={`Rename ${item.filename}`}
                className="shrink-0"
                onClick={() => onRenameChange(item.id, true)}
                size="icon-xs"
                type="button"
                variant="ghost"
              >
                <RenameUploadIcon aria-hidden="true" />
              </IconButton>
            ) : null}
          </div>
          <span className="ml-auto flex shrink-0 items-center gap-2">
            {ingestionEnabled ? (
              locked ? (
                <span className="text-supporting text-muted-foreground">
                  {ingestorChoiceLabel(item.ingestor)}
                </span>
              ) : (
                <IngestorPicker
                  className="max-w-40"
                  filenames={[item.filename]}
                  ingestors={ingestors}
                  label={`Ingestor for ${item.filename}`}
                  onChange={(choice) => onSetIngestor(item.id, choice)}
                  presentation="inline"
                  value={item.ingestor}
                />
              )
            ) : null}
            {locked ? null : (
              <IconButton
                label={`Remove ${item.filename} from the upload list`}
                onClick={() => onRemove(item.id)}
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <CloseIcon aria-hidden="true" />
              </IconButton>
            )}
          </span>
        </div>
        <RowDetail
          datasetMfid={datasetMfid}
          issues={issues}
          item={item}
          onCancelReplace={onCancelReplace}
          onConfirmReplace={onConfirmReplace}
          onRetryIngestion={onRetryIngestion}
          replaceTarget={replaceTarget}
          size={size}
          uploading={uploading}
        />
      </div>
    </li>
  )
})

function ReplaceExistingAction({
  item,
  onConfirmReplace,
  target,
}: {
  item: UploadItem
  onConfirmReplace: (id: string, target: UploadReplaceTarget) => void
  target: UploadReplaceTarget
}) {
  return (
    <Button
      aria-label={`Replace the existing ${item.filename}`}
      onClick={() => onConfirmReplace(item.id, target)}
      size="xs"
      type="button"
      variant="outline"
    >
      <ReplaceFileIcon aria-hidden="true" data-icon="inline-start" />
      Replace existing file
    </Button>
  )
}

function RowDetail({
  datasetMfid,
  issues,
  item,
  onCancelReplace,
  onConfirmReplace,
  onRetryIngestion,
  replaceTarget,
  size,
  uploading,
}: {
  datasetMfid?: string
  issues: readonly string[]
  item: UploadItem
  onCancelReplace: (id: string) => void
  onConfirmReplace: (id: string, target: UploadReplaceTarget) => void
  onRetryIngestion: (datasetMfid: string, id: string) => Promise<void>
  replaceTarget?: UploadReplaceTarget
  size: number
  uploading: boolean
}) {
  const { state } = item
  if (state.status === "active") {
    if (state.phase === "completing") {
      return (
        <p
          className="text-supporting text-muted-foreground tabular-nums"
          role="status"
        >
          {formatBytes(size)} · Verifying checksum
        </p>
      )
    }
    const preparing = state.preparedBytes < size
    return (
      <div className="flex flex-col gap-1">
        <TransferProgress
          detail={
            state.phase === "preparing"
              ? `Preparing ${Math.floor((state.preparedBytes / size) * 100)}%`
              : estimateText(state.estimate)
          }
          label={`Uploading ${item.filename}`}
          max={size}
          value={state.uploadedBytes}
        />
        <p className="text-supporting text-muted-foreground tabular-nums">
          {formatBytes(state.uploadedBytes)} of {formatBytes(size)}
          {preparing && state.phase === "uploading"
            ? ` · preparing ${Math.floor((state.preparedBytes / size) * 100)}%`
            : ""}
        </p>
      </div>
    )
  }
  if (state.status === "done") {
    return (
      <div
        className="flex flex-wrap items-center gap-x-2 gap-y-1 text-supporting text-muted-foreground"
        role="status"
      >
        <MfidText presentation="supporting" value={state.file.mfid} />
        <span className="tabular-nums">· {formatBytes(size)}</span>
        {item.replace ? <span>· Replaced existing file</span> : null}
        {state.ingestion === "requested" ? (
          <span>· Ingestion requested</span>
        ) : state.ingestion === "requesting" ? (
          <span>· Requesting ingestion</span>
        ) : state.ingestion ? (
          <>
            <span className="text-destructive">
              · {state.ingestion.message}
            </span>
            {datasetMfid ? (
              <Button
                onClick={() => void onRetryIngestion(datasetMfid, item.id)}
                size="xs"
                type="button"
                variant="outline"
              >
                <RetryIngestionIcon
                  aria-hidden="true"
                  data-icon="inline-start"
                />
                Retry ingestion
              </Button>
            ) : null}
          </>
        ) : null}
      </div>
    )
  }
  if (state.status === "error") {
    return (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <InlineError size="supporting">{state.message}</InlineError>
        {state.replaceable && replaceTarget && !uploading ? (
          <ReplaceExistingAction
            item={item}
            onConfirmReplace={onConfirmReplace}
            target={replaceTarget}
          />
        ) : null}
      </div>
    )
  }
  if (issues.length && !uploading) {
    return (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <InlineError size="supporting">{issues[0]}</InlineError>
        {issues[0] === EXISTING_FILE_ISSUE && replaceTarget ? (
          <ReplaceExistingAction
            item={item}
            onConfirmReplace={onConfirmReplace}
            target={replaceTarget}
          />
        ) : null}
      </div>
    )
  }
  if (item.replace && !uploading && state.status === "staged") {
    return (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-supporting text-muted-foreground">
        <span className="tabular-nums">
          {formatBytes(size)} · Replaces the existing file
        </span>
        <Button
          aria-label={`Keep the existing ${item.filename}`}
          onClick={() => onCancelReplace(item.id)}
          size="xs"
          type="button"
          variant="ghost"
        >
          <KeepExistingFileIcon aria-hidden="true" data-icon="inline-start" />
          Keep existing
        </Button>
      </div>
    )
  }
  return (
    <p className="text-supporting text-muted-foreground tabular-nums">
      {formatBytes(size)}
      {state.status === "aborted"
        ? " · Upload cancelled"
        : uploading
          ? " · Queued"
          : ""}
    </p>
  )
}
