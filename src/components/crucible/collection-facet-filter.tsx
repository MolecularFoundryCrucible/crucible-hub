import { useEffect, useState } from "react"
import { useInfiniteQuery } from "@tanstack/react-query"

import { ComboboxStatus } from "@/components/crucible/resource-search-combobox"
import { useWorkspaceScope } from "@/components/crucible/workspace-provider"
import { personDisplayName } from "@/components/crucible/person-identity"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { searchDebounceMs } from "@/lib/timing"
import { formatUsername } from "@/lib/username"
import { cn } from "@/lib/utils"
import { resourceDisplayName } from "@/lib/resource-name"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"
import {
  datasetFacetQueryOptions,
  sampleFacetQueryOptions,
} from "@/data/crucible/facets.queries"
import type { FacetContext } from "@/data/crucible/facets.queries"
import { instrumentFacetQueryOptions } from "@/data/crucible/instruments.queries"
import type { InstrumentFacetFilters } from "@/data/crucible/instruments.queries"
import { projectFacetQueryOptions } from "@/data/crucible/projects.queries"
import type { ProjectFacetFilters } from "@/data/crucible/projects.queries"
import { accessRoleLabel } from "@/components/crucible/access-role-badge"
import type {
  DatasetFacetField,
  DatasetFacetFilters,
  FacetField,
  FacetSelection,
  InstrumentFacetField,
  ProjectFacetField,
  SampleFacetField,
  SampleFacetFilters,
  WorkspaceFacetBucket,
} from "@/data/crucible/facets"

export type { FacetSelection } from "@/data/crucible/facets"

const facetFilterOrdering = { direction: "desc", sort: "count" } as const
/** Typing loads more values until this many match, up to the page cap. */
const searchMatchTarget = 20
const searchAutoPageLimit = 3

export function SampleFacetFilter({
  enabled,
  field,
  filters,
  ...props
}: FacetFilterProps & { field: SampleFacetField }) {
  const scope = useWorkspaceScope()
  const search = useFacetSearch()
  const options = (facetQuery?: string) =>
    sampleFacetQueryOptions(scope, field, filters, {
      facetQuery,
      ordering: facetFilterOrdering,
    })
  const query = useInfiniteQuery({ ...options(), enabled })
  const searched = useInfiniteQuery({
    ...options(search.facetQuery),
    enabled: enabled && Boolean(search.facetQuery),
  })
  return (
    <FacetFilter
      field={field}
      query={query}
      search={search}
      searched={searched}
      {...props}
    />
  )
}

export function DatasetFacetFilter({
  enabled,
  field,
  filters,
  ...props
}: FacetFilterProps & { field: DatasetFacetField }) {
  const scope = useWorkspaceScope()
  const search = useFacetSearch()
  const options = (facetQuery?: string) =>
    datasetFacetQueryOptions(scope, field, filters, {
      facetQuery,
      ordering: facetFilterOrdering,
    })
  const query = useInfiniteQuery({ ...options(), enabled })
  const searched = useInfiniteQuery({
    ...options(search.facetQuery),
    enabled: enabled && Boolean(search.facetQuery),
  })
  return (
    <FacetFilter
      field={field}
      query={query}
      search={search}
      searched={searched}
      {...props}
    />
  )
}

export function InstrumentFacetFilter({
  enabled,
  field,
  filters,
  ...props
}: Omit<FacetFilterProps, "filters"> & {
  field: InstrumentFacetField
  filters: InstrumentFacetFilters
}) {
  const scope = useWorkspaceScope()
  const search = useFacetSearch()
  const options = (facetQuery?: string) =>
    instrumentFacetQueryOptions(
      scope,
      field,
      filters,
      facetFilterOrdering,
      facetQuery
    )
  const query = useInfiniteQuery({ ...options(), enabled })
  const searched = useInfiniteQuery({
    ...options(search.facetQuery),
    enabled: enabled && Boolean(search.facetQuery),
  })
  return (
    <FacetFilter
      field={field}
      omitNull={field === "location" || field === "owner"}
      query={query}
      search={search}
      searched={searched}
      {...props}
    />
  )
}

export function ProjectFacetFilter({
  enabled,
  field,
  filters,
  ...props
}: Omit<FacetFilterProps, "filters"> & {
  field: ProjectFacetField
  filters: ProjectFacetFilters
}) {
  const scope = useWorkspaceScope()
  const search = useFacetSearch()
  const options = (facetQuery?: string) =>
    projectFacetQueryOptions(
      scope,
      field,
      filters,
      facetFilterOrdering,
      facetQuery
    )
  const query = useInfiniteQuery({ ...options(), enabled })
  const searched = useInfiniteQuery({
    ...options(search.facetQuery),
    enabled: enabled && Boolean(search.facetQuery),
  })
  return (
    <FacetFilter
      field={field}
      query={query}
      search={search}
      searched={searched}
      {...props}
    />
  )
}

/** A project role as people read it; the owner is the project lead. */
export function projectRoleLabel(role: string) {
  return role === "owner" ? "Lead" : accessRoleLabel(role)
}

type FacetFilterProps = {
  enabled: boolean
  filters: FacetContext & DatasetFacetFilters & SampleFacetFilters
  id: string
  label: string
  onChange: (selection: FacetSelection) => void
  /** Name to show for a selected value that has not loaded yet. */
  selectedLabel?: string
  selection: FacetSelection
}

type FacetSearch = {
  facetQuery: string | undefined
  setTyped: (typed: string) => void
  typed: string
}

/** The typed search and the debounced `facet_query` the API receives. */
function useFacetSearch(): FacetSearch {
  const [typed, setTyped] = useState("")
  const debounced = useDebouncedValue(typed.trim(), searchDebounceMs)
  return { facetQuery: debounced || undefined, setTyped, typed }
}

type FacetQuery = {
  data?: { pages: readonly { items: readonly WorkspaceFacetBucket[] }[] }
  fetchNextPage: () => Promise<unknown>
  hasNextPage: boolean
  isError: boolean
  isFetchNextPageError: boolean
  isFetchingNextPage: boolean
  isPending: boolean
  refetch: () => Promise<unknown>
}

/**
 * Values come from the API: typing searches them with `facet_query`, which
 * leaves out the unset bucket, so that one is matched here by its label.
 */
function FacetFilter({
  field,
  omitNull = false,
  query,
  search,
  searched,
  selectedLabel,
  selection,
  ...props
}: Omit<FacetFilterProps, "enabled" | "filters"> & {
  field: FacetField
  omitNull?: boolean
  query: FacetQuery
  search: FacetSearch
  searched: FacetQuery
}) {
  const typed = search.typed.trim().toLowerCase()
  const toOption = (bucket: WorkspaceFacetBucket): FilterValueOption => ({
    count: bucket.count,
    label: facetBucketLabel(bucket, field),
    selection:
      bucket.value === null
        ? { kind: "null" }
        : { kind: "value", value: bucket.value },
  })
  const all = (query.data?.pages.flatMap((page) => page.items) ?? [])
    .filter((bucket) => !omitNull || bucket.value !== null)
    .map(toOption)
  const active = search.facetQuery ? searched : query
  const options = !typed
    ? all
    : [
        ...all.filter(
          (option) =>
            option.selection.kind === "null" &&
            option.label.toLowerCase().includes(typed)
        ),
        ...(search.facetQuery
          ? (searched.data?.pages.flatMap((page) => page.items) ?? []).map(
              toOption
            )
          : all.filter(
              (option) =>
                option.selection.kind === "value" &&
                option.label.toLowerCase().includes(typed)
            )),
      ]
  return (
    <FilterValuePicker
      {...props}
      hasMore={active.hasNextPage}
      loadMore={() => void active.fetchNextPage()}
      loadingMore={active.isFetchingNextPage}
      loadMoreFailed={active.isFetchNextPageError}
      nullLabel={facetNullLabel(field)}
      onSearchChange={search.setTyped}
      options={options}
      pending={active.isPending}
      retry={() => void active.refetch()}
      failed={active.isError}
      selectedLabel={selectedLabel}
      selection={selection}
    />
  )
}

export type FilterValueOption = {
  count?: number
  label: string
  selection: FacetSelection
}

type PickerItem = FilterValueOption & { key: string }

/**
 * A searchable single-value filter: typing narrows the loaded values, more
 * values load inside the popup as it scrolls or while a search finds too few,
 * and the unspecified value stays first.
 */
export function FilterValuePicker({
  failed = false,
  hasMore = false,
  id,
  label,
  loadMore,
  loadMoreFailed = false,
  loadingMore = false,
  nullLabel = "Unspecified",
  onChange,
  onSearchChange,
  options,
  pending = false,
  retry,
  selectedLabel,
  selection,
}: {
  failed?: boolean
  hasMore?: boolean
  id: string
  label: string
  loadMore?: () => void
  loadMoreFailed?: boolean
  loadingMore?: boolean
  nullLabel?: string
  onChange: (selection: FacetSelection) => void
  /** Searches on the server: options already match, so none are filtered. */
  onSearchChange?: (search: string) => void
  options: readonly FilterValueOption[]
  pending?: boolean
  retry?: () => void
  selectedLabel?: string
  selection: FacetSelection
}) {
  const [open, setOpen] = useState(false)
  const [typed, setTypedState] = useState("")
  const [chosen, setChosen] = useState<PickerItem | null>(null)
  function setTyped(next: string) {
    setTypedState(next)
    onSearchChange?.(next)
  }
  const loaded = options.map((option): PickerItem => ({
    ...option,
    key: encodeSelection(option.selection),
  }))
  const all = [
    ...loaded.filter((item) => item.selection.kind === "null"),
    ...loaded.filter((item) => item.selection.kind === "value"),
  ]
  const selectedKey =
    selection.kind === "all" ? undefined : encodeSelection(selection)
  const selected =
    selection.kind === "all"
      ? null
      : (all.find((item) => item.key === selectedKey) ??
        (chosen?.key === selectedKey ? chosen : undefined) ?? {
          key: encodeSelection(selection),
          label:
            selection.kind === "null"
              ? nullLabel
              : (selectedLabel ?? facetValueLabel(selection.value)),
          selection,
        })
  const search = typed.trim().toLowerCase()
  if (
    selected &&
    !(search && onSearchChange) &&
    !all.some((item) => item.key === selected.key)
  ) {
    all.unshift(selected)
  }
  const items =
    search && !onSearchChange
      ? all.filter((item) => item.label.toLowerCase().includes(search))
      : all
  const canLoadMore = hasMore && !loadingMore && !failed && loadMore
  const [autoLoad, setAutoLoad] = useState({ count: 0, search })
  const autoLoaded = autoLoad.search === search ? autoLoad.count : 0
  const searchCapped =
    !onSearchChange &&
    Boolean(search) &&
    items.length < searchMatchTarget &&
    autoLoaded >= searchAutoPageLimit

  useEffect(() => {
    if (
      !onSearchChange &&
      open &&
      search &&
      items.length < searchMatchTarget &&
      autoLoaded < searchAutoPageLimit &&
      canLoadMore
    ) {
      setAutoLoad({ count: autoLoaded + 1, search })
      loadMore()
    }
  }, [
    autoLoaded,
    canLoadMore,
    items.length,
    loadMore,
    onSearchChange,
    open,
    search,
  ])

  function loadMoreNearEnd(element: HTMLElement) {
    const nearEnd =
      element.scrollHeight - element.scrollTop - element.clientHeight < 48
    if (nearEnd && canLoadMore) loadMore()
  }

  const noun = label.toLowerCase()
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Combobox<PickerItem>
        autoHighlight
        filter={null}
        isItemEqualToValue={(item, value) => item.key === value.key}
        itemToStringLabel={(item) => item.label}
        items={items}
        loopFocus
        onInputValueChange={(next, details) => {
          if (details.reason === "input-change") setTyped(next)
        }}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen)
          if (!nextOpen) setTyped("")
        }}
        onValueChange={(item) => {
          setChosen(item)
          onChange(item ? item.selection : { kind: "all" })
          setTyped("")
        }}
        open={open}
        value={selected}
      >
        <ComboboxInput
          autoComplete="off"
          className="w-full"
          clearLabel={`Clear ${noun}`}
          id={id}
          onClick={() => setOpen(true)}
          placeholder={`Any ${noun}`}
          showClear={selected !== null}
        />
        <ComboboxContent className="sm:w-max sm:max-w-md">
          {items.length > 0 ? (
            <ComboboxList
              aria-label={`${label} values`}
              onScroll={(event) => loadMoreNearEnd(event.currentTarget)}
            >
              {(item: PickerItem) => (
                <ComboboxItem key={item.key} value={item}>
                  <span
                    className={cn(
                      "line-clamp-2 min-w-0 flex-1 break-words",
                      item.selection.kind === "null" && "text-muted-foreground"
                    )}
                  >
                    {item.label}
                  </span>
                  {item.count === undefined ? null : (
                    <span className="shrink-0 text-supporting text-muted-foreground tabular-nums">
                      {item.count.toLocaleString()}
                    </span>
                  )}
                </ComboboxItem>
              )}
            </ComboboxList>
          ) : null}
          {pending || loadingMore ? (
            <ComboboxStatus role="status">
              Loading {noun} values…
            </ComboboxStatus>
          ) : failed ? (
            <ComboboxStatus role="alert">
              {loadMoreFailed
                ? `More ${noun} values could not be loaded.`
                : `${label} values could not be loaded.`}{" "}
              {retry ? (
                <Button
                  onClick={() => (loadMoreFailed ? loadMore?.() : retry())}
                  size="xs"
                  type="button"
                  variant="ghost"
                >
                  Retry
                </Button>
              ) : null}
            </ComboboxStatus>
          ) : searchCapped && canLoadMore ? (
            <ComboboxStatus>
              {items.length === 0
                ? `No loaded ${noun} values match.`
                : `More ${noun} values may match.`}{" "}
              <Button
                onClick={() => loadMore()}
                size="xs"
                type="button"
                variant="ghost"
              >
                Load more
              </Button>
            </ComboboxStatus>
          ) : items.length === 0 ? (
            <ComboboxStatus>
              {search ? `No ${noun} values match.` : `No ${noun} values.`}
            </ComboboxStatus>
          ) : null}
        </ComboboxContent>
      </Combobox>
    </Field>
  )
}

function facetValueLabel(value: string | null) {
  if (value === null) return "Unspecified"
  return value === "" ? "Empty value" : value
}

export function facetNullLabel(field: FacetField) {
  if (field === "owner") return "Unknown owner"
  if (field === "lead") return "No lead"
  if (field === "role") return "Not a member"
  if (field === "instrument") return "No registered instrument"
  if (field === "project") return "No primary project"
  return "Unspecified"
}

export function facetBucketLabel(
  bucket: WorkspaceFacetBucket,
  field: FacetField
) {
  if (bucket.value === null) return facetNullLabel(field)
  if (field === "role") return projectRoleLabel(bucket.value)
  if (bucket.label !== null && bucket.label !== undefined) {
    return bucket.label === "" ? facetValueLabel(bucket.value) : bucket.label
  }
  if (field === "lead" && bucket.lead) {
    return personDisplayName(bucket.lead)
  }
  if (field === "owner" && bucket.owner) {
    const name = personDisplayName(bucket.owner)
    const username = formatUsername(bucket.owner.username, "handle")
    return username && name !== username ? `${name} (${username})` : name
  }
  if (field === "instrument" && bucket.instrument) {
    return resourceDisplayName(
      "instrument",
      bucket.instrument.instrument_name,
      {
        identifier: bucket.instrument.instrument_id,
        mfid: bucket.instrument.unique_id,
      }
    )
  }
  if (field === "project" && bucket.project) {
    return resourceDisplayName("project", bucket.project.title, {
      identifier: bucket.project.project_id,
      mfid: bucket.project.unique_id,
    })
  }
  return facetValueLabel(bucket.value)
}

function encodeSelection(selection: FacetSelection) {
  if (selection.kind === "all") return "all"
  if (selection.kind === "null") return "null"
  return JSON.stringify(["value", selection.value])
}
