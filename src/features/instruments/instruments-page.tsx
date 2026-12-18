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
  DateRangeFilter,
  dateRangeLabel,
} from "@/components/crucible/date-range-filter"
import { createdRange } from "@/data/crucible/collection-filters"
import { StatusBadge } from "@/components/crucible/status-badge"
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
import type { WorkspaceInstrument } from "@/data/crucible/workspace-source"
import {
  cursorPageTotal,
  flattenCursorPages,
} from "@/data/crucible/cursor-pages"
import { useDefaultSort } from "@/features/preferences/data-group-by"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { searchDebounceMs } from "@/lib/timing"
import { InstrumentFacetFilter } from "@/components/crucible/collection-facet-filter"
import type {
  FacetSelection,
  InstrumentFacetField,
} from "@/data/crucible/facets"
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
  { field: "status", kind: "lifecycle", label: "Status" },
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
      ...createdRange(search),
      cursor: search.cursor,
      direction: queryDirection,
      includeOwner: true,
      includeTotal: true,
      instrumentType: search.instrumentType,
      limit: instrumentPageLimit,
      location: search.location,
      manufacturer: search.manufacturer,
      instrumentTypeIsNull: search.instrumentTypeIsNull,
      manufacturerIsNull: search.manufacturerIsNull,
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
    search.createdFrom ||
    search.createdTo ||
    search.instrumentType ||
    search.instrumentTypeIsNull ||
    search.manufacturerIsNull ||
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

const instrumentNullKeys: Partial<
  Record<
    InstrumentTextField | "ownerId",
    "instrumentTypeIsNull" | "manufacturerIsNull"
  >
> = {
  instrumentType: "instrumentTypeIsNull",
  manufacturer: "manufacturerIsNull",
}

/** Text filters ready for the API, with an unset selection winning. */
function detailFilters(values: InstrumentFilterValues) {
  return {
    ...createdRange(values),
    instrumentType: values.instrumentTypeIsNull
      ? undefined
      : values.instrumentType?.trim() || undefined,
    instrumentTypeIsNull: values.instrumentTypeIsNull,
    location: values.location?.trim() || undefined,
    manufacturer: values.manufacturerIsNull
      ? undefined
      : values.manufacturer?.trim() || undefined,
    manufacturerIsNull: values.manufacturerIsNull,
  }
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
  const [rangeError, setRangeError] = useState<string>()
  const valuesKey = JSON.stringify({
    affiliation: values.affiliation,
    createdFrom: values.createdFrom,
    createdTo: values.createdTo,
    direction: values.direction,
    instrumentType: values.instrumentType,
    location: values.location,
    manufacturer: values.manufacturer,
    instrumentTypeIsNull: values.instrumentTypeIsNull,
    manufacturerIsNull: values.manufacturerIsNull,
    ownerId: values.ownerId,
    sort: values.sort,
    status: values.status,
  })

  useEffect(() => {
    setDraft(JSON.parse(valuesKey) as InstrumentFilterValues)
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
  const countKey = useDebouncedValue(
    JSON.stringify({
      ...baseFilters,
      ...detailFilters(draft),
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
  const createdBoundsFilters = {
    ...(JSON.parse(countKey) as typeof baseFilters &
      Partial<Record<InstrumentTextField, string>>),
    createdFrom: undefined,
    createdTo: undefined,
    includeOwner: false,
    includeTotal: false,
    limit: 1,
  }
  const firstCreated = useQuery({
    ...instrumentsQueryOptions(scope, {
      ...createdBoundsFilters,
      direction: "asc",
      sort: "created",
    }),
    enabled: open,
  })
  const lastCreated = useQuery({
    ...instrumentsQueryOptions(scope, {
      ...createdBoundsFilters,
      direction: "desc",
      sort: "created",
    }),
    enabled: open,
  })

  const effectiveStatus = values.status ?? "active"
  const appliedCreated = createdRange(values)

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
      values.instrumentTypeIsNull
        ? "Type: Unspecified"
        : values.instrumentType
          ? `Type: ${values.instrumentType}`
          : undefined
    ),
    collectionActiveFilter(
      "created",
      dateRangeLabel("Created", {
        from: appliedCreated.createdFrom,
        to: appliedCreated.createdTo,
      })
    ),
    collectionActiveFilter(
      "location",
      values.location ? `Location: ${values.location}` : undefined
    ),
    collectionActiveFilter(
      "manufacturer",
      values.manufacturerIsNull
        ? "Manufacturer: Unspecified"
        : values.manufacturer
          ? `Manufacturer: ${values.manufacturer}`
          : undefined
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
        ...detailFilters(next),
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
    if (
      draft.createdFrom &&
      draft.createdTo &&
      draft.createdFrom > draft.createdTo
    ) {
      setRangeError("The end date must not be before the start date.")
      return
    }
    setRangeError(undefined)
    setOpen(false)
    updateSearch(draft)
  }

  function reset() {
    setRangeError(undefined)
    setDraft(defaults)
  }

  function clear() {
    reset()
    updateSearch(defaults)
  }

  function changeOpen(nextOpen: boolean) {
    setOpen(nextOpen)
    if (nextOpen) setDraft(values)
  }

  function removeFilter(id: string) {
    if (id === "status") {
      updateSearch({ ...values, status: undefined })
    } else if (id === "affiliation") {
      updateSearch({ ...values, affiliation: undefined })
    } else if (id === "owner") {
      updateSearch({ ...values, ownerId: undefined })
    } else if (id === "instrument-type") {
      updateSearch({
        ...values,
        instrumentType: undefined,
        instrumentTypeIsNull: undefined,
      })
    } else if (id === "created") {
      updateSearch({ ...values, createdFrom: undefined, createdTo: undefined })
    } else if (id === "location") {
      updateSearch({ ...values, location: undefined })
    } else if (id === "manufacturer") {
      updateSearch({
        ...values,
        manufacturer: undefined,
        manufacturerIsNull: undefined,
      })
    }
  }

  const formId = "instrument-filters"

  const facetFilters = { ...baseFilters, ...detailFilters(draft) }

  function facetPicker(
    field: InstrumentFacetField,
    key: InstrumentTextField | "ownerId",
    id: string,
    label: string,
    selectedLabel?: string
  ) {
    const value = draft[key]
    const nullKey = instrumentNullKeys[key]
    const selection: FacetSelection =
      nullKey && draft[nullKey]
        ? { kind: "null" }
        : value
          ? { kind: "value", value }
          : { kind: "all" }
    return (
      <InstrumentFacetFilter
        enabled={open}
        field={field}
        filters={facetFilters}
        id={id}
        label={label}
        onChange={(next) =>
          setDraft((current) => ({
            ...current,
            [key]: next.kind === "value" ? next.value : undefined,
            ...(nullKey
              ? { [nullKey]: next.kind === "null" ? true : undefined }
              : {}),
          }))
        }
        selectedLabel={selectedLabel}
        selection={selection}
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
          {facetPicker(
            "owner",
            "ownerId",
            "instrument-filter-owner",
            "Manager",
            draft.ownerId === values.ownerId ? resolvedOwnerName : undefined
          )}
        </FilterSection>
        <FilterSection title="Details">
          {facetPicker(
            "instrument_type",
            "instrumentType",
            "instrument-filter-type",
            "Instrument type"
          )}
          {facetPicker(
            "location",
            "location",
            "instrument-filter-location",
            "Location"
          )}
          {facetPicker(
            "manufacturer",
            "manufacturer",
            "instrument-filter-manufacturer",
            "Manufacturer"
          )}
        </FilterSection>
        <FilterSection title="Created">
          <DateRangeFilter
            bounds={{
              earliest: firstCreated.data?.items[0]?.creation_time,
              latest: lastCreated.data?.items[0]?.creation_time,
            }}
            boundsPending={firstCreated.isPending || lastCreated.isPending}
            errors={{ to: rangeError }}
            idPrefix="instrument-filter-created"
            onChange={({ from, to }) => {
              setRangeError(undefined)
              setDraft((current) => ({
                ...current,
                createdFrom: from,
                createdTo: to,
              }))
            }}
            value={{ from: draft.createdFrom, to: draft.createdTo }}
          />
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
  status: (instrument) =>
    instrument.status ? (
      <StatusBadge status={instrument.status} />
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
