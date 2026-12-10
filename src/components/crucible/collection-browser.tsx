import { useInfiniteQuery } from "@tanstack/react-query"
import { useEffect, useId, useRef, useState } from "react"

import {
  PersonIdentity,
  personIsServiceAccount,
} from "@/components/crucible/person-identity"
import { CollectionUpdateStatus } from "@/components/crucible/collection-state"
import { DelayedPendingIcon } from "@/components/crucible/pending-icon"
import { PendingRegion } from "@/components/crucible/pending-region"
import { PrincipalTypeIcon } from "@/components/crucible/resource-type-icon"
import { SummaryFieldIcon } from "@/components/crucible/summary-field-icon"
import { useWorkspaceScope } from "@/components/crucible/workspace-provider"
import { SortableHeaderButton } from "@/components/crucible/sortable-header-button"
import { CollectionGroupContext } from "@/components/crucible/collection-group-context"
import { HideGroupsIcon, ShowGroupsIcon } from "@/components/crucible/icons"
import { Button } from "@/components/ui/button"
import { TruncatedText } from "@/components/ui/truncation-tooltip"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Field, FieldLabel } from "@/components/ui/field"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useViewerPresentation } from "@/hooks/use-viewer-presentation"
import {
  groupsCookie,
  readDocumentCookies,
  writePresentationCookie,
} from "@/lib/viewer-presentation"
import { facetOrderingForGroupOrder } from "@/data/crucible/collection-browse"
import { cn } from "@/lib/utils"
import type {
  CollectionBrowseOption,
  CollectionGroupOrder,
} from "@/data/crucible/collection-browse"
import type { SortDirection } from "@/data/crucible/collection-query"
import {
  datasetFacetQueryOptions,
  sampleFacetQueryOptions,
} from "@/data/crucible/facets.queries"
import type { FacetContext } from "@/data/crucible/facets.queries"
import type {
  DatasetFacetField,
  DatasetFacetFilters,
  FacetSelection,
  SampleFacetField,
  SampleFacetFilters,
  WorkspaceFacetBucket,
} from "@/data/crucible/facets"
import { facetBucketLabel } from "./collection-facet-filter"

/**
 * A collection's toolbar and results, kept closer to each other than to the
 * page header, so every directory spaces its list the same way.
 */
export function CollectionSection({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-4" data-slot="collection-section">
      {children}
    </div>
  )
}

/**
 * A collection's controls: what is shown (`primary` views, then `filters`)
 * on the left, how it is shown (`actions` such as Group by and Refresh) on
 * the right.
 */
export function CollectionToolbar({
  actions,
  filters,
  primary,
  sticky = true,
}: {
  actions?: React.ReactNode
  filters?: React.ReactNode
  primary?: React.ReactNode
  sticky?: boolean
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-wrap items-center justify-between gap-3",
        sticky &&
          "sm:sticky sm:top-app-header sm:z-(--layer-sticky) sm:-mx-2 sm:border-b sm:bg-background/95 sm:px-2 sm:py-2 sm:backdrop-blur"
      )}
      data-slot="collection-toolbar"
    >
      {primary || filters ? (
        <div className="flex min-h-9 min-w-0 grow flex-wrap items-center gap-2">
          {primary}
          {filters}
        </div>
      ) : null}
      {actions ? (
        <div
          className={cn(
            "flex min-h-9 min-w-0 flex-wrap items-center gap-2",
            primary || filters ? "sm:ml-auto" : "ml-auto"
          )}
        >
          {actions}
        </div>
      ) : null}
    </div>
  )
}

export function CollectionGroupControl<TField extends string>({
  disabled = false,
  field,
  id,
  onChange,
  options,
  view,
}: {
  disabled?: boolean
  field: TField
  id: string
  onChange: (field: TField | undefined) => void
  options: readonly CollectionBrowseOption<TField>[]
  view: "grouped" | "list"
}) {
  return (
    <Field className="w-auto min-w-0 flex-none" orientation="horizontal">
      <FieldLabel className="shrink-0 whitespace-nowrap" htmlFor={id}>
        Group by
      </FieldLabel>
      <NativeSelect
        className="w-auto min-w-0"
        disabled={disabled}
        id={id}
        onChange={(event) => {
          const next = options.find(
            (option) => option.value === event.target.value
          )
          onChange(next?.value)
        }}
        value={view === "grouped" ? field : ""}
      >
        <NativeSelectOption value="">None</NativeSelectOption>
        {options.map((option) => (
          <NativeSelectOption key={option.value} value={option.value}>
            {option.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </Field>
  )
}

export function SampleCollectionBrowser({
  children,
  direction,
  field,
  filters,
  onOrderChange,
  order,
  onSelect,
  selection,
}: CollectionBrowserProps<SampleFacetField>) {
  const scope = useWorkspaceScope()
  const query = useInfiniteQuery(
    sampleFacetQueryOptions(scope, field, filters, {
      excludeField: false,
      ordering: facetOrderingForGroupOrder(order, direction),
    })
  )
  return (
    <CollectionBrowser
      direction={direction}
      field={field}
      onOrderChange={onOrderChange}
      onSelect={onSelect}
      order={order}
      query={query}
      selection={selection}
    >
      {children}
    </CollectionBrowser>
  )
}

export function DatasetCollectionBrowser({
  children,
  direction,
  field,
  filters,
  onOrderChange,
  order,
  onSelect,
  selection,
}: CollectionBrowserProps<DatasetFacetField>) {
  const scope = useWorkspaceScope()
  const query = useInfiniteQuery(
    datasetFacetQueryOptions(scope, field, filters, {
      excludeField: false,
      ordering: facetOrderingForGroupOrder(order, direction),
    })
  )
  return (
    <CollectionBrowser
      direction={direction}
      field={field}
      onOrderChange={onOrderChange}
      onSelect={onSelect}
      order={order}
      query={query}
      selection={selection}
    >
      {children}
    </CollectionBrowser>
  )
}

type CollectionBrowserProps<
  TField extends DatasetFacetField | SampleFacetField,
> = {
  children: React.ReactNode
  direction: SortDirection
  field: TField
  filters: FacetContext & DatasetFacetFilters & SampleFacetFilters
  onOrderChange: (order: CollectionGroupOrder, direction: SortDirection) => void
  order: CollectionGroupOrder
  onSelect: (selection: FacetSelection) => void
  selection: FacetSelection
}

type FacetQuery = {
  data?: { pages: readonly { items: readonly WorkspaceFacetBucket[] }[] }
  fetchNextPage: () => Promise<unknown>
  hasNextPage: boolean
  isError: boolean
  isFetchNextPageError: boolean
  isFetching: boolean
  isFetchingNextPage: boolean
  isPending: boolean
  refetch: () => Promise<unknown>
}

function CollectionBrowser({
  children,
  direction,
  field,
  onOrderChange,
  onSelect,
  order,
  query,
  selection,
}: {
  children: React.ReactNode
  direction: SortDirection
  field: DatasetFacetField | SampleFacetField
  onOrderChange: (order: CollectionGroupOrder, direction: SortDirection) => void
  onSelect: (selection: FacetSelection) => void
  order: CollectionGroupOrder
  query: FacetQuery
  selection: FacetSelection
}) {
  const items = query.data?.pages.flatMap((page) => page.items) ?? []
  const updating = query.isFetching && !query.isFetchingNextPage
  const title = facetFieldLabel(field)
  const selectionLabel = facetFieldSelectionLabel(field)
  const selected = selection.kind !== "all"
  const selectedBucket = items.find((bucket) =>
    sameSelection(
      selection,
      bucket.value === null
        ? { kind: "null" }
        : { kind: "value", value: bucket.value }
    )
  )
  const selectedAvailable = selectedBucket !== undefined
  const listId = useId()
  const list = useRef<HTMLDivElement>(null)
  const showButton = useRef<HTMLButtonElement>(null)
  const pendingFocus = useRef<"list" | "show" | null>(null)
  const presentation = useViewerPresentation()
  const [hidden, setHidden] = useState(() =>
    typeof document === "undefined"
      ? presentation.groupsHidden
      : readDocumentCookies()[groupsCookie] === "hidden"
  )
  const [reopened, setReopened] = useState(false)
  const selectionKey = facetSelectionKey(selection)
  const [shownSelection, setShownSelection] = useState(selectionKey)
  if (shownSelection !== selectionKey) {
    setShownSelection(selectionKey)
    setReopened(false)
  }

  useEffect(() => {
    const target = pendingFocus.current
    const element = list.current
    if (!target || !element) return
    pendingFocus.current = null
    if (!element.checkVisibility()) showButton.current?.focus()
    else if (target === "list") {
      ;(
        element.querySelector<HTMLElement>('nav [aria-current="page"]') ??
        element.querySelector<HTMLElement>("nav button")
      )?.focus()
    }
  }, [hidden, reopened, selectionKey])

  function choose(next: FacetSelection) {
    pendingFocus.current = "show"
    onSelect(next)
  }

  function showList(show: boolean) {
    pendingFocus.current = show ? "list" : "show"
    setHidden(!show)
    setReopened(show)
    writePresentationCookie(groupsCookie, show ? "shown" : "hidden")
  }

  const listLabel = title.toLowerCase()
  return (
    <CollectionGroupContext.Provider value={selected ? field : undefined}>
      <div
        className="collection-browser grid min-w-0 items-start gap-4"
        data-groups-hidden={(selected && hidden) || undefined}
        data-groups-reopened={reopened || undefined}
        data-selected={selected || undefined}
      >
        <Card
          className="group-directory-card"
          data-facet-field={field}
          id={listId}
          ref={list}
          size="sm"
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="entity-icon-well entity-icon-well-sm">
                <FacetFieldIcon field={field} />
              </span>
              <span>{title}</span>
            </CardTitle>
            {selected ? (
              <CardAction>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        aria-controls={listId}
                        aria-expanded
                        aria-label={`Hide ${listLabel}`}
                        onClick={() => showList(false)}
                        size="icon"
                        type="button"
                        variant="ghost"
                      />
                    }
                  >
                    <HideGroupsIcon aria-hidden="true" />
                  </TooltipTrigger>
                  <TooltipContent>Hide {listLabel}</TooltipContent>
                </Tooltip>
              </CardAction>
            ) : null}
          </CardHeader>
          <CardContent className="px-2">
            <CollectionUpdateStatus
              label={`${title} groups`}
              updating={updating}
            />
            <CollectionGroupHeaders
              direction={direction}
              field={field}
              onChange={onOrderChange}
              order={order}
            />
            {query.isPending ? (
              <div className="grid gap-1" aria-label={`Loading ${title}`}>
                {Array.from({ length: 4 }, (_, index) => (
                  <Skeleton className="h-8 w-full" key={index} />
                ))}
              </div>
            ) : query.isError && items.length === 0 ? (
              <Empty className="min-h-32 border" role="alert">
                <EmptyHeader>
                  <EmptyTitle>Groups unavailable</EmptyTitle>
                  <EmptyDescription>
                    The grouped values could not be loaded.
                  </EmptyDescription>
                </EmptyHeader>
                <Button
                  onClick={() => void query.refetch()}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  Retry
                </Button>
              </Empty>
            ) : items.length === 0 ? (
              <Empty className="min-h-32 border">
                <EmptyHeader>
                  <EmptyTitle>No groups found</EmptyTitle>
                </EmptyHeader>
              </Empty>
            ) : (
              <PendingRegion
                pending={updating}
                render={
                  <nav aria-label={`${title} groups`} className="grid gap-1" />
                }
              >
                {selection.kind !== "all" && !selectedAvailable ? (
                  <Button
                    aria-current="page"
                    className="group-directory-columns grid w-full text-left"
                    size="list-item"
                    onClick={() => choose(selection)}
                    type="button"
                    variant="ghost"
                  >
                    <span className="flex min-w-0 items-center gap-2 overflow-hidden">
                      <FacetFieldIcon field={field} />
                      <span className={groupNameWrap(field)}>
                        {facetBucketLabel(
                          {
                            count: 0,
                            value:
                              selection.kind === "null"
                                ? null
                                : selection.value,
                          },
                          field
                        )}
                      </span>
                    </span>
                    <span aria-hidden="true" />
                  </Button>
                ) : null}
                {items.map((bucket) => {
                  const bucketSelection: FacetSelection =
                    bucket.value === null
                      ? { kind: "null" }
                      : { kind: "value", value: bucket.value }
                  const active = sameSelection(selection, bucketSelection)
                  return (
                    <Button
                      aria-current={active ? "page" : undefined}
                      className="group-directory-columns grid w-full text-left"
                      size="list-item"
                      key={bucket.value === null ? "null" : bucket.value}
                      onClick={() => {
                        if (!active) choose(bucketSelection)
                      }}
                      type="button"
                      variant="ghost"
                    >
                      <span
                        className={cn(
                          "flex min-w-0 items-center gap-2 overflow-hidden",
                          !active && "text-body"
                        )}
                      >
                        <FacetFieldIcon bucket={bucket} field={field} />
                        <FacetBucketName bucket={bucket} field={field} />
                      </span>
                      <span className="justify-self-end text-supporting text-muted-foreground tabular-nums">
                        {bucket.count}
                      </span>
                    </Button>
                  )
                })}
              </PendingRegion>
            )}
            {items.length ? (
              <div className="pt-2">
                {query.isFetchNextPageError ? (
                  <Button
                    onClick={() => void query.fetchNextPage()}
                    size="sm"
                    type="button"
                    variant="ghost"
                  >
                    Retry more groups
                  </Button>
                ) : query.hasNextPage ? (
                  <Button
                    disabled={query.isFetchingNextPage}
                    onClick={() => void query.fetchNextPage()}
                    size="sm"
                    type="button"
                    variant="ghost"
                  >
                    <DelayedPendingIcon
                      data-icon="inline-start"
                      pending={query.isFetchingNextPage}
                    />
                    Load more groups
                  </Button>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>
        <div className="flex min-w-0 flex-col gap-3">
          {selected ? (
            <div className="group-directory-bar flex-wrap items-center gap-x-3 gap-y-2">
              <Button
                aria-controls={listId}
                aria-expanded={false}
                onClick={() => showList(true)}
                ref={showButton}
                type="button"
                variant="outline"
              >
                <ShowGroupsIcon aria-hidden="true" data-icon="inline-start" />
                Show {listLabel}
              </Button>
              <p className="flex min-w-0 items-center gap-2 text-label">
                <FacetFieldIcon bucket={selectedBucket} field={field} />
                <span className={cn("min-w-0", groupNameWrap(field))}>
                  {facetBucketLabel(
                    selectedBucket ?? {
                      count: 0,
                      value: selection.kind === "null" ? null : selection.value,
                    },
                    field
                  )}
                </span>
                {selectedBucket ? (
                  <span className="text-supporting text-muted-foreground tabular-nums">
                    {selectedBucket.count}
                  </span>
                ) : null}
              </p>
            </div>
          ) : null}
          {selected ? (
            children
          ) : (
            <Empty className="min-h-state border">
              <EmptyHeader>
                <EmptyTitle>
                  Choose {indefiniteArticle(selectionLabel)} {selectionLabel}
                </EmptyTitle>
                <EmptyDescription>
                  Select a group to browse its resources.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </div>
      </div>
    </CollectionGroupContext.Provider>
  )
}

/** Sessions are identifiers, so they break anywhere to show their distinguishing end. */
function groupNameWrap(field: DatasetFacetField | SampleFacetField) {
  return field === "session" ? "break-all" : "wrap-anywhere"
}

function facetSelectionKey(selection: FacetSelection) {
  return selection.kind === "value"
    ? `value:${selection.value}`
    : selection.kind
}

function CollectionGroupHeaders({
  direction,
  field,
  onChange,
  order,
}: {
  direction: SortDirection
  field: DatasetFacetField | SampleFacetField
  onChange: (order: CollectionGroupOrder, direction: SortDirection) => void
  order: CollectionGroupOrder
}) {
  return (
    <div className="group-directory-columns grid items-center pb-1">
      <SortableHeaderButton
        active={order === "name"}
        className="justify-self-start"
        direction={direction}
        label={facetFieldColumnLabel(field)}
        onChange={(nextDirection) => onChange("name", nextDirection)}
        preferredDirection="asc"
      />
      <SortableHeaderButton
        active={order === "count"}
        className="justify-self-end"
        direction={direction}
        label="Count"
        onChange={(nextDirection) => onChange("count", nextDirection)}
        preferredDirection="desc"
      />
    </div>
  )
}

function FacetBucketName({
  bucket,
  field,
}: {
  bucket: WorkspaceFacetBucket
  field: DatasetFacetField | SampleFacetField
}) {
  const label = facetBucketLabel(bucket, field)
  if (field === "owner" && bucket.owner) {
    return (
      <TruncatedText className="truncate" label={label}>
        <PersonIdentity
          className="block min-w-0 truncate"
          nameStyle="abbreviated"
          person={bucket.owner}
          presentation="inline"
        />
      </TruncatedText>
    )
  }
  return <TruncatedText className={groupNameWrap(field)}>{label}</TruncatedText>
}

function FacetFieldIcon({
  bucket,
  field,
}: {
  bucket?: WorkspaceFacetBucket
  field: DatasetFacetField | SampleFacetField
}) {
  if (field === "owner") {
    if (!bucket) {
      return <PrincipalTypeIcon data-icon="inline-start" type="user" />
    }
    return bucket.owner ? (
      <PrincipalTypeIcon
        data-icon="inline-start"
        type={personIsServiceAccount(bucket.owner) ? "service_account" : "user"}
      />
    ) : (
      <PrincipalTypeIcon data-icon="inline-start" type="unknown" />
    )
  }
  const summaryFieldType =
    field === "data_format"
      ? "data-format"
      : field === "sample_type"
        ? "data-type"
        : field
  return (
    <SummaryFieldIcon
      className="mt-0"
      data-icon="inline-start"
      type={summaryFieldType}
    />
  )
}

function facetFieldLabel(field: DatasetFacetField | SampleFacetField) {
  if (field === "sample_type") return "Sample types"
  if (field === "data_format") return "Data formats"
  if (field === "owner") return "Owners"
  if (field === "instrument") return "Instruments"
  if (field === "project") return "Primary projects"
  if (field === "session") return "Sessions"
  return "Measurements"
}

function facetFieldSelectionLabel(field: DatasetFacetField | SampleFacetField) {
  if (field === "sample_type") return "sample type"
  if (field === "data_format") return "data format"
  if (field === "owner") return "owner"
  if (field === "instrument") return "instrument"
  if (field === "project") return "primary project"
  if (field === "session") return "session"
  return "measurement"
}

function facetFieldColumnLabel(field: DatasetFacetField | SampleFacetField) {
  if (field === "sample_type") return "Sample type"
  if (field === "data_format") return "Data format"
  if (field === "owner") return "Owner"
  if (field === "instrument") return "Instrument"
  if (field === "project") return "Project"
  if (field === "session") return "Session"
  return "Measurement"
}

function indefiniteArticle(value: string) {
  return /^[aeiou]/i.test(value) ? "an" : "a"
}

function sameSelection(left: FacetSelection, right: FacetSelection) {
  return (
    left.kind === right.kind &&
    (left.kind !== "value" ||
      (right.kind === "value" && left.value === right.value))
  )
}
