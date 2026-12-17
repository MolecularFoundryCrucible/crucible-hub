import { useEffect, useMemo, useState } from "react"
import type { ReactNode } from "react"
import {
  useInfiniteQuery,
  useQuery,
  useSuspenseQuery,
} from "@tanstack/react-query"
import { Link, getRouteApi } from "@tanstack/react-router"
import type { z } from "zod"
import { resourceDisplayName } from "@/lib/resource-name"
import { statusLabel } from "@/lib/status"
import {
  CollectionSection,
  CollectionToolbar,
} from "@/components/crucible/collection-browser"
import {
  collectionActiveFilter,
  collectionActiveFilters,
  CollectionFilterPanel,
  FilterChoice,
  FilterForm,
  FilterSection,
} from "@/components/crucible/collection-filter-panel"
import { CollectionPagination } from "@/components/crucible/collection-pagination"
import {
  CollectionLoadError,
  CollectionTablePending,
  CollectionUpdateError,
  CollectionUpdateStatus,
} from "@/components/crucible/collection-state"
import { PageHeader } from "@/components/crucible/page-header"
import { PageLayout } from "@/components/crucible/page-layout"
import { PendingRegion } from "@/components/crucible/pending-region"
import { PersonLink } from "@/components/crucible/person-link"
import { RefreshButton } from "@/components/crucible/refresh-button"
import { ResourceChooser } from "@/components/crucible/resource-chooser"
import { ResourceCreationLink } from "@/components/crucible/resource-creation-actions"
import { ResourceDirectoryName } from "@/components/crucible/resource-directory-name-cell"
import { ActivityTime } from "@/components/crucible/activity-time"
import { CollectionEmpty } from "@/components/crucible/collection-empty"
import { instrumentCollectionLayout } from "@/components/crucible/data-table/directory-columns"
import type { InstrumentColumnId } from "@/components/crucible/data-table/directory-columns"
import { DirectoryCollectionTable } from "@/components/crucible/directory-collection-table"
import { LocalDateTime } from "@/components/crucible/local-date-time"
import { MfidText } from "@/components/crucible/mfid-text"
import { ResourceFullPageLink } from "@/components/crucible/resource-full-page-link"
import { TruncatedText } from "@/components/ui/truncation-tooltip"
import { useWorkspaceScope } from "@/components/crucible/workspace-provider"
import { accountQueryOptions } from "@/data/crucible/account.queries"
import { Card, CardContent } from "@/components/ui/card"
import { Field, FieldLabel } from "@/components/ui/field"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import type { TableSortField } from "@/components/crucible/table-sort-control"
import {
  instrumentPageLimit,
  instrumentsCursorQueryOptions,
  instrumentsQueryOptions,
} from "@/data/crucible/instruments.queries"
import { personQueryOptions } from "@/data/crucible/people.queries"
import type {
  InstrumentAffiliation,
  SortDirection,
} from "@/data/crucible/collection-query"
import { instrumentStatuses } from "@/data/crucible/instrument-status"
import { defaultDirectoryOrdering } from "@/data/crucible/preferences"
import type {
  WorkspaceInstrument,
  WorkspaceSearchResult,
} from "@/data/crucible/workspace-source"
import {
  cursorPageTotal,
  flattenCursorPages,
} from "@/data/crucible/cursor-pages"
import { useDefaultSort } from "@/features/preferences/data-group-by"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { searchDebounceMs } from "@/lib/timing"
import { FilterValuePicker } from "@/components/crucible/collection-facet-filter"
import type { FilterValueOption } from "@/components/crucible/collection-facet-filter"
import type { instrumentSortFieldSchema } from "@/data/crucible/preferences"
import type {
  instrumentSearchSchema,
  instrumentStatusFilterSchema,
} from "@/features/instruments/instruments-search"

const route = getRouteApi("/_app/instruments/")

export type InstrumentSortField = z.infer<typeof instrumentSortFieldSchema>

const sortFields = [
  { field: "name", label: "Instrument", preferredDirection: "asc" },
  { field: "location", label: "Location" },
  { field: "owner", label: "Manager" },
  { field: "created", kind: "date", label: "Created" },
  { field: "activity", kind: "date", label: "Last activity" },
] as const satisfies readonly TableSortField<InstrumentSortField>[]

type InstrumentStatusFilter = z.infer<typeof instrumentStatusFilterSchema>

type InstrumentSearch = z.infer<typeof instrumentSearchSchema>

export function InstrumentsPage() {
  const scope = useWorkspaceScope()
  const { data: account } = useSuspenseQuery(accountQueryOptions(scope))
  const loaderData = route.useLoaderData()
  const defaultSort = useDefaultSort(loaderData?.defaultSort)
  const preferredSort = defaultSort?.instruments ?? defaultDirectoryOrdering
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const status = search.status ?? "active"
  const sort = search.sort ?? preferredSort.sort
  const queryDirection =
    search.direction ?? (search.sort ? undefined : preferredSort.direction)
  const direction = queryDirection ?? "asc"
  const instrumentResult = useInfiniteQuery(
    instrumentsCursorQueryOptions(scope, {
      affiliation: search.affiliation,
      cursor: search.cursor,
      direction: queryDirection,
      includeOwner: true,
      includeTotal: true,
      instrumentType: search.instrumentType,
      limit: instrumentPageLimit,
      location: search.location,
      manufacturer: search.manufacturer,
      ownerId: search.ownerId,
      sort,
      status: status === "all" ? undefined : status,
    })
  )
  const instruments = useMemo(
    () => flattenCursorPages(instrumentResult.data?.pages),
    [instrumentResult.data]
  )
  const total = cursorPageTotal(instrumentResult.data?.pages)
  const updating =
    instrumentResult.isFetching && !instrumentResult.isFetchingNextPage
  const hasSecondaryFilters = Boolean(
    search.ownerId ||
    search.instrumentType ||
    search.location ||
    search.manufacturer
  )

  function handleSortChange(
    nextField: InstrumentSortField,
    nextDirection: SortDirection
  ) {
    void navigate({
      replace: true,
      search: (previous) => ({
        ...previous,
        cursor: undefined,
        direction: nextDirection,
        sort: nextField,
      }),
      state: {},
      to: "/instruments",
    })
  }

  return (
    <PageLayout>
      <InstrumentsPageHeader
        canRegister={account.capabilities.can_register_instrument}
      />
      <CollectionSection>
        <CollectionToolbar
          actions={
            <RefreshButton
              label="Refresh instruments"
              onClick={() => void instrumentResult.refetch()}
              refreshing={updating}
            />
          }
          filters={<InstrumentDirectoryFilters values={search} />}
        />
        {instrumentResult.isPending ? (
          <CollectionTablePending
            label="instruments"
            presentation="instruments"
          />
        ) : instrumentResult.isError && !instrumentResult.data ? (
          <>
            <CollectionLoadError
              label="Instruments"
              retry={() => void instrumentResult.refetch()}
            />
          </>
        ) : (
          <>
            {instrumentResult.isError &&
            !instrumentResult.isFetchNextPageError ? (
              <CollectionUpdateError
                label="Instruments"
                preserved
                retry={() => void instrumentResult.refetch()}
              />
            ) : null}
            <InstrumentCollection
              affiliation={search.affiliation}
              direction={direction}
              hasNextPage={Boolean(instrumentResult.hasNextPage)}
              hasSecondaryFilters={hasSecondaryFilters}
              instruments={instruments}
              isLoadingMore={instrumentResult.isFetchingNextPage}
              loadMoreError={instrumentResult.isFetchNextPageError}
              onLoadMore={() => void instrumentResult.fetchNextPage()}
              onSortChange={handleSortChange}
              sort={sort}
              status={status}
              total={total}
              updating={updating}
            />
          </>
        )}
      </CollectionSection>
    </PageLayout>
  )
}

export function InstrumentsRoutePending() {
  const scope = useWorkspaceScope()
  const { data: account } = useQuery(accountQueryOptions(scope))
  const search = route.useSearch()
  return (
    <PageLayout>
      <InstrumentsPageHeader
        canRegister={account?.capabilities.can_register_instrument === true}
      />
      <CollectionSection>
        <CollectionToolbar
          actions={
            <RefreshButton
              label="Refresh instruments"
              onClick={() => undefined}
              refreshing={false}
            />
          }
          filters={<InstrumentDirectoryFilters values={search} />}
        />
        <CollectionTablePending
          label="instruments"
          presentation="instruments"
        />
      </CollectionSection>
    </PageLayout>
  )
}

type InstrumentFilterValues = Omit<InstrumentSearch, "cursor">

type InstrumentTextField = "instrumentType" | "location" | "manufacturer"

const instrumentTextFields = {
  instrumentType: "instrument_type",
  location: "location",
  manufacturer: "manufacturer",
} as const satisfies Record<InstrumentTextField, keyof WorkspaceInstrument>

/** Instruments one suggestion request can return, the API maximum. */
const instrumentSuggestionLimit = 1000

function sameText(left: string | null | undefined, right: string | undefined) {
  return (
    (left ?? "").trim().toLowerCase() === (right ?? "").trim().toLowerCase()
  )
}

/** Distinct values of one text field among instruments matching the others. */
function instrumentValueOptions(
  instruments: readonly WorkspaceInstrument[],
  field: InstrumentTextField,
  draft: InstrumentFilterValues
): FilterValueOption[] {
  const counts = new Map<string, { count: number; label: string }>()
  for (const instrument of instruments) {
    const matchesOthers = (
      Object.keys(instrumentTextFields) as InstrumentTextField[]
    ).every(
      (other) =>
        other === field ||
        !draft[other] ||
        sameText(instrument[instrumentTextFields[other]], draft[other])
    )
    const value = instrument[instrumentTextFields[field]]?.trim()
    if (!matchesOthers || !value) continue
    const key = value.toLowerCase()
    const entry = counts.get(key)
    counts.set(key, {
      count: (entry?.count ?? 0) + 1,
      label: entry?.label ?? value,
    })
  }
  return [...counts.values()]
    .sort(
      (left, right) =>
        right.count - left.count || left.label.localeCompare(right.label)
    )
    .map((entry) => ({
      count: entry.count,
      label: entry.label,
      selection: { kind: "value", value: entry.label },
    }))
}

function InstrumentDirectoryFilters({
  values,
}: {
  values: InstrumentFilterValues
}) {
  const navigate = route.useNavigate()
  const scope = useWorkspaceScope()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<InstrumentFilterValues>(values)
  const [ownerName, setOwnerName] = useState<string>()
  const valuesKey = JSON.stringify({
    affiliation: values.affiliation,
    direction: values.direction,
    instrumentType: values.instrumentType,
    location: values.location,
    manufacturer: values.manufacturer,
    ownerId: values.ownerId,
    sort: values.sort,
    status: values.status,
  })

  useEffect(() => {
    setDraft(JSON.parse(valuesKey) as InstrumentFilterValues)
    setOwnerName(undefined)
  }, [valuesKey])

  const ownerResult = useQuery({
    ...personQueryOptions(scope, values.ownerId ?? ""),
    enabled: Boolean(values.ownerId),
  })
  const resolvedOwnerName = ownerResult.data
    ? `${ownerResult.data.first_name} ${ownerResult.data.last_name}`.trim()
    : undefined
  const draftStatus = draft.status ?? "active"
  const baseFilters = {
    affiliation: draft.affiliation,
    ownerId: draft.ownerId,
    status: draftStatus === "all" ? undefined : draftStatus,
  }
  const suggestions = useQuery({
    ...instrumentsQueryOptions(scope, {
      ...baseFilters,
      includeOwner: false,
      includeTotal: false,
      limit: instrumentSuggestionLimit,
    }),
    enabled: open,
  })
  const countKey = useDebouncedValue(
    JSON.stringify({
      ...baseFilters,
      instrumentType: draft.instrumentType?.trim() || undefined,
      location: draft.location?.trim() || undefined,
      manufacturer: draft.manufacturer?.trim() || undefined,
    }),
    searchDebounceMs
  )
  const count = useQuery({
    ...instrumentsQueryOptions(scope, {
      ...(JSON.parse(countKey) as typeof baseFilters &
        Partial<Record<InstrumentTextField, string>>),
      includeOwner: false,
      includeTotal: true,
      limit: 1,
    }),
    enabled: open,
  })

  const effectiveStatus = values.status ?? "active"

  const active = collectionActiveFilters(
    collectionActiveFilter(
      "status",
      effectiveStatus !== "active"
        ? `Status: ${
            effectiveStatus === "all"
              ? "All statuses"
              : statusLabel("resource", effectiveStatus)
          }`
        : undefined
    ),
    collectionActiveFilter(
      "affiliation",
      values.affiliation === "owner"
        ? "Management: Owned by me"
        : values.affiliation === "managed"
          ? "Management: Managed by me"
          : undefined
    ),
    collectionActiveFilter(
      "owner",
      values.ownerId
        ? `Manager: ${resolvedOwnerName ?? values.ownerId}`
        : undefined
    ),
    collectionActiveFilter(
      "instrument-type",
      values.instrumentType ? `Type: ${values.instrumentType}` : undefined
    ),
    collectionActiveFilter(
      "location",
      values.location ? `Location: ${values.location}` : undefined
    ),
    collectionActiveFilter(
      "manufacturer",
      values.manufacturer ? `Manufacturer: ${values.manufacturer}` : undefined
    )
  )
  const defaults: InstrumentFilterValues = {
    direction: values.direction,
    sort: values.sort,
  }

  function updateSearch(next: InstrumentFilterValues) {
    void navigate({
      search: () => ({
        affiliation: next.affiliation,
        cursor: undefined,
        direction: next.sort ? next.direction : undefined,
        instrumentType: next.instrumentType?.trim() || undefined,
        location: next.location?.trim() || undefined,
        manufacturer: next.manufacturer?.trim() || undefined,
        ownerId: next.ownerId?.trim() || undefined,
        sort: next.sort,
        status:
          !next.status || next.status === "active" ? undefined : next.status,
      }),
      state: {},
      to: "/instruments",
    })
  }

  function apply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setOpen(false)
    updateSearch(draft)
  }

  function reset() {
    setDraft(defaults)
    setOwnerName(undefined)
  }

  function clear() {
    reset()
    updateSearch(defaults)
  }

  function changeOpen(nextOpen: boolean) {
    setOpen(nextOpen)
    if (nextOpen) {
      setDraft(values)
      setOwnerName(undefined)
    }
  }

  function removeFilter(id: string) {
    if (id === "status") {
      updateSearch({ ...values, status: undefined })
    } else if (id === "affiliation") {
      updateSearch({ ...values, affiliation: undefined })
    } else if (id === "owner") {
      updateSearch({ ...values, ownerId: undefined })
    } else if (id === "instrument-type") {
      updateSearch({ ...values, instrumentType: undefined })
    } else if (id === "location") {
      updateSearch({ ...values, location: undefined })
    } else if (id === "manufacturer") {
      updateSearch({ ...values, manufacturer: undefined })
    }
  }

  const selectedOwner: WorkspaceSearchResult | undefined = draft.ownerId
    ? {
        context: null,
        kind: "person",
        name:
          ownerName ??
          (draft.ownerId === values.ownerId ? resolvedOwnerName : undefined) ??
          draft.ownerId,
        unique_id: draft.ownerId,
      }
    : undefined
  const instruments = suggestions.data?.items ?? []
  const formId = "instrument-filters"

  function textPicker(field: InstrumentTextField, id: string, label: string) {
    const value = draft[field]
    return (
      <FilterValuePicker
        failed={suggestions.isError}
        id={id}
        label={label}
        onChange={(selection) =>
          setDraft((current) => ({
            ...current,
            [field]: selection.kind === "value" ? selection.value : undefined,
          }))
        }
        options={instrumentValueOptions(instruments, field, draft)}
        pending={suggestions.isPending}
        retry={() => void suggestions.refetch()}
        selection={value ? { kind: "value", value } : { kind: "all" }}
      />
    )
  }

  return (
    <CollectionFilterPanel
      activeFilters={active}
      formId={formId}
      onClearFilters={clear}
      onOpenChange={changeOpen}
      onRemoveFilter={removeFilter}
      onReset={reset}
      open={open}
      resetDisabled={JSON.stringify(draft) === JSON.stringify(defaults)}
      resultCount={count.data?.total ?? undefined}
      resultNoun={["instrument", "instruments"]}
      title="Instrument filters"
    >
      <FilterForm id={formId} onSubmit={apply}>
        <FilterSection title="Scope">
          <Field>
            <FieldLabel htmlFor="instrument-filter-status">
              Lifecycle status
            </FieldLabel>
            <NativeSelect
              className="w-full"
              id="instrument-filter-status"
              onChange={(event) => {
                const nextStatus = event.target.value as InstrumentStatusFilter
                setDraft((current) => ({
                  ...current,
                  status: nextStatus === "active" ? undefined : nextStatus,
                }))
              }}
              value={draftStatus}
            >
              {instrumentStatuses.map((candidate) => (
                <NativeSelectOption key={candidate} value={candidate}>
                  {statusLabel("resource", candidate)}
                </NativeSelectOption>
              ))}
              <NativeSelectOption value="all">All statuses</NativeSelectOption>
            </NativeSelect>
          </Field>
          <FilterChoice
            label="Management"
            onChange={(affiliation) =>
              setDraft((current) => ({
                ...current,
                affiliation: affiliation === "all" ? undefined : affiliation,
              }))
            }
            options={[
              { label: "All", value: "all" },
              { label: "Owned by me", value: "owner" },
              { label: "Managed by me", value: "managed" },
            ]}
            value={draft.affiliation ?? "all"}
          />
          <Field>
            <FieldLabel htmlFor="instrument-filter-owner">Manager</FieldLabel>
            <ResourceChooser
              emptyLabel="Any manager"
              excludeServiceAccounts
              kind="person"
              onChange={(person) => {
                setDraft((current) => ({
                  ...current,
                  ownerId: person?.unique_id,
                }))
                setOwnerName(person?.name)
              }}
              presentation="filter"
              triggerId="instrument-filter-owner"
              value={selectedOwner}
            />
          </Field>
        </FilterSection>
        <FilterSection title="Details">
          {textPicker(
            "instrumentType",
            "instrument-filter-type",
            "Instrument type"
          )}
          {textPicker("location", "instrument-filter-location", "Location")}
          {textPicker(
            "manufacturer",
            "instrument-filter-manufacturer",
            "Manufacturer"
          )}
        </FilterSection>
      </FilterForm>
    </CollectionFilterPanel>
  )
}

function InstrumentsPageHeader({ canRegister }: { canRegister: boolean }) {
  return (
    <PageHeader
      actions={
        canRegister ? (
          <ResourceCreationLink
            kind="instrument"
            label="Register instrument"
            render={<Link to="/instruments/new" />}
          />
        ) : null
      }
      divider={false}
      title="Instruments"
    />
  )
}

function instrumentName(instrument: WorkspaceInstrument) {
  return resourceDisplayName("instrument", instrument.instrument_name, {
    identifier: instrument.instrument_id?.trim(),
    mfid: instrument.unique_id,
  })
}

const instrumentCells: Record<
  InstrumentColumnId,
  (instrument: WorkspaceInstrument) => ReactNode
> = {
  name: (instrument) => (
    <ResourceDirectoryName
      identifier={instrument.instrument_id?.trim()}
      kind="instrument"
      mfid={instrument.unique_id}
      name={instrumentName(instrument)}
    />
  ),
  location: (instrument) => (
    <TruncatedText className="block truncate" label={instrument.location}>
      {instrument.location || "-"}
    </TruncatedText>
  ),
  manager: (instrument) =>
    instrument.owner ? (
      <PersonLink
        nameStyle="abbreviated"
        person={instrument.owner}
        presentation="collection"
      />
    ) : (
      <span aria-label="Not available">-</span>
    ),
  created: (instrument) => (
    <LocalDateTime fallback="-" value={instrument.creation_time} />
  ),
  activity: (instrument) => (
    <ActivityTime fallback="None yet" value={instrument.last_activity_at} />
  ),
  mfid: (instrument) => <MfidText value={instrument.unique_id} />,
  open: (instrument) => (
    <ResourceFullPageLink
      kind="instrument"
      mfid={instrument.unique_id}
      name={instrumentName(instrument)}
      presentation="table"
    />
  ),
}

function InstrumentCollection({
  affiliation,
  direction = "asc",
  hasNextPage,
  hasSecondaryFilters,
  instruments,
  isLoadingMore,
  loadMoreError,
  onLoadMore,
  onSortChange,
  sort,
  status,
  total,
  updating,
}: {
  affiliation?: InstrumentAffiliation
  direction?: SortDirection
  hasNextPage: boolean
  hasSecondaryFilters: boolean
  instruments: readonly WorkspaceInstrument[]
  isLoadingMore: boolean
  loadMoreError: boolean
  onLoadMore: () => void
  onSortChange: (field: InstrumentSortField, direction: SortDirection) => void
  sort?: InstrumentSortField
  status: InstrumentStatusFilter
  total: number | null
  updating: boolean
}) {
  const statusName =
    status === "all" ? "" : `${statusLabel("resource", status).toLowerCase()} `
  const description =
    affiliation === "owner"
      ? `You do not own any ${statusName}instruments.`
      : affiliation
        ? `You do not manage any ${statusName}instruments.`
        : statusName
          ? `No ${statusName}instruments are available to this account.`
          : undefined
  return (
    <>
      <CollectionUpdateStatus label="instruments" updating={updating} />
      <PendingRegion pending={updating} render={<Card />}>
        <CardContent className="px-0">
          <DirectoryCollectionTable
            ariaLabel="Instrument directory"
            cells={instrumentCells}
            direction={direction}
            empty={
              <CollectionEmpty
                cause={hasSecondaryFilters ? "filters" : undefined}
                description={hasSecondaryFilters ? undefined : description}
                noun="instruments"
              />
            }
            items={instruments}
            layout={instrumentCollectionLayout}
            onSort={onSortChange}
            sort={sort}
            sortFields={sortFields}
            tableId="instruments"
          />
        </CardContent>
      </PendingRegion>
      {instruments.length ? (
        <CollectionPagination
          disabled={updating}
          hasNextPage={hasNextPage}
          isError={loadMoreError}
          isLoading={isLoadingMore}
          label="instruments"
          loaded={instruments.length}
          onLoadMore={onLoadMore}
          total={total}
        />
      ) : null}
    </>
  )
}
