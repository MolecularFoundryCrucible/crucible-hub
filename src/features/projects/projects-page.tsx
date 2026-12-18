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
import {
  CollectionSection,
  CollectionToolbar,
} from "@/components/crucible/collection-browser"
import {
  collectionActiveFilter,
  collectionActiveFilters,
  CollectionFilterPanel,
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
import { ProjectRoleBadge } from "@/components/crucible/project-members"
import { RefreshButton } from "@/components/crucible/refresh-button"
import { ResourceCreationLink } from "@/components/crucible/resource-creation-actions"
import { ResourceDirectoryName } from "@/components/crucible/resource-directory-name-cell"
import { ActivityTime } from "@/components/crucible/activity-time"
import { CollectionEmpty } from "@/components/crucible/collection-empty"
import { projectCollectionLayout } from "@/components/crucible/data-table/directory-columns"
import type { ProjectColumnId } from "@/components/crucible/data-table/directory-columns"
import { DirectoryCollectionTable } from "@/components/crucible/directory-collection-table"
import { LocalDateTime } from "@/components/crucible/local-date-time"
import { MfidText } from "@/components/crucible/mfid-text"
import { ResourceFullPageLink } from "@/components/crucible/resource-full-page-link"
import { useWorkspaceScope } from "@/components/crucible/workspace-provider"
import { accountQueryOptions } from "@/data/crucible/account.queries"
import { defaultDirectoryOrdering } from "@/data/crucible/preferences"
import type { IdentityScope } from "@/data/crucible/query-keys"
import { SyncProjectsButton } from "@/features/project-membership/sync-projects-button"
import { Card, CardContent } from "@/components/ui/card"
import type { TableSortField } from "@/components/crucible/table-sort-control"
import {
  ProjectFacetFilter,
  projectRoleLabel,
} from "@/components/crucible/collection-facet-filter"
import { personDisplayName } from "@/components/crucible/person-identity"
import {
  projectPageLimit,
  projectsCursorQueryOptions,
  projectsQueryOptions,
} from "@/data/crucible/projects.queries"
import type { SortDirection } from "@/data/crucible/collection-query"
import {
  cursorPageTotal,
  flattenCursorPages,
} from "@/data/crucible/cursor-pages"
import type { WorkspaceProject } from "@/data/crucible/workspace-source"
import { useDefaultSort } from "@/features/preferences/data-group-by"
import {
  facetChoicesFromSearch,
  facetSearchFromChoices,
} from "@/data/crucible/facet-filter-search"
import { projectFacetFields } from "@/data/crucible/facet-fields"
import type { FacetChoice } from "@/data/crucible/facet-fields"
import {
  facetChoiceSelection,
  facetChoiceSummary,
  selectionFacetChoice,
  setFacetSearchChoice,
} from "@/data/crucible/filter-draft"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { searchDebounceMs } from "@/lib/timing"
import {
  DateRangeFilter,
  dateRangeLabel,
} from "@/components/crucible/date-range-filter"
import type { projectSortFieldSchema } from "@/data/crucible/preferences"
import type { projectSearchSchema } from "@/features/projects/projects-search"
import { projectDirectoryFilters } from "@/features/projects/projects-search"
import { personQueryOptions } from "@/data/crucible/people.queries"

const route = getRouteApi("/_app/projects/")

export type ProjectSortField = z.infer<typeof projectSortFieldSchema>

const sortFields = [
  { field: "name", label: "Project", preferredDirection: "asc" },
  { field: "lead", label: "Lead" },
  { field: "role", kind: "rank", label: "Role" },
  { field: "created", kind: "date", label: "Created" },
  { field: "activity", kind: "date", label: "Last activity" },
] as const satisfies readonly TableSortField<ProjectSortField>[]

type ProjectSearch = z.infer<typeof projectSearchSchema>

export function ProjectsPage() {
  const scope = useWorkspaceScope()
  const { data: account } = useSuspenseQuery(accountQueryOptions(scope))
  const loaderData = route.useLoaderData()
  const defaultSort = useDefaultSort(loaderData?.defaultSort)
  const preferredSort = defaultSort?.projects ?? defaultDirectoryOrdering
  const search = route.useSearch()
  const navigate = route.useNavigate()

  const effectiveSort = search.sort ?? preferredSort.sort
  const queryDirection =
    search.direction ?? (search.sort ? undefined : preferredSort.direction)
  const apiSort = effectiveSort === "name" ? "title" : effectiveSort

  const projectResult = useInfiniteQuery(
    projectsCursorQueryOptions(scope, {
      ...projectDirectoryFilters(search),
      cursor: search.cursor,
      direction: queryDirection,
      includeTotal: true,
      limit: projectPageLimit,
      sort: apiSort,
    })
  )

  const projects = useMemo(
    () => flattenCursorPages(projectResult.data?.pages),
    [projectResult.data]
  )
  const total = cursorPageTotal(projectResult.data?.pages)
  const updating = projectResult.isFetching && !projectResult.isFetchingNextPage

  const sort = effectiveSort
  const direction = queryDirection ?? "asc"
  const hasActiveFilters = Boolean(
    search.activeSince ||
    search.affiliation ||
    search.createdFrom ||
    search.createdTo ||
    Object.keys(facetChoicesFromSearch(projectFacetFields, search)).length
  )

  function handleSortChange(
    nextField: ProjectSortField,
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
      to: "/projects",
    })
  }

  return (
    <PageLayout>
      <ProjectsPageHeader
        canCreate={account.capabilities.can_create_project}
        canSync={!account.is_service_account}
        scope={scope}
      />
      <CollectionSection>
        <CollectionToolbar
          actions={
            <RefreshButton
              label="Refresh projects"
              onClick={() => void projectResult.refetch()}
              refreshing={updating}
            />
          }
          filters={<ProjectDirectoryFilters values={search} />}
        />
        {projectResult.isPending ? (
          <CollectionTablePending label="projects" presentation="projects" />
        ) : projectResult.isError && !projectResult.data ? (
          <>
            <CollectionLoadError
              label="Projects"
              retry={() => void projectResult.refetch()}
            />
          </>
        ) : (
          <>
            {projectResult.isError && !projectResult.isFetchNextPageError ? (
              <CollectionUpdateError
                label="Projects"
                preserved
                retry={() => void projectResult.refetch()}
              />
            ) : null}
            <ProjectCollection
              accountUserMfid={account.unique_id}
              affiliation={
                isOwnerRoleOnly(projectDirectoryFilters(search).facets.role)
                  ? "owner"
                  : undefined
              }
              direction={direction}
              hasActiveFilters={hasActiveFilters}
              hasNextPage={Boolean(projectResult.hasNextPage)}
              isLoadingMore={projectResult.isFetchingNextPage}
              loadMoreError={projectResult.isFetchNextPageError}
              onLoadMore={() => void projectResult.fetchNextPage()}
              onSortChange={handleSortChange}
              projects={projects}
              sort={sort}
              total={total}
              updating={updating}
            />
          </>
        )}
      </CollectionSection>
    </PageLayout>
  )
}

export function ProjectsRoutePending() {
  const scope = useWorkspaceScope()
  const { data: account } = useQuery(accountQueryOptions(scope))
  return (
    <PageLayout>
      <ProjectsPageHeader
        canCreate={account?.capabilities.can_create_project === true}
        canSync={account?.is_service_account === false}
        scope={scope}
      />
      <CollectionSection>
        <CollectionToolbar
          actions={
            <RefreshButton
              label="Refresh projects"
              onClick={() => undefined}
              refreshing={false}
            />
          }
          filters={<ProjectDirectoryFilters values={route.useSearch()} />}
        />
        <CollectionTablePending label="projects" presentation="projects" />
      </CollectionSection>
    </PageLayout>
  )
}

function ProjectsPageHeader({
  canCreate,
  canSync,
  scope,
}: {
  canCreate: boolean
  canSync: boolean
  scope: IdentityScope
}) {
  return (
    <PageHeader
      actions={
        canCreate || canSync ? (
          <div className="flex flex-wrap gap-2">
            {canSync ? <SyncProjectsButton scope={scope} /> : null}
            {canCreate ? (
              <ResourceCreationLink
                kind="project"
                label="Create project"
                render={<Link to="/projects/new" />}
              />
            ) : null}
          </div>
        ) : null
      }
      divider={false}
      title="Projects"
    />
  )
}

type ProjectFilterValues = Omit<ProjectSearch, "cursor">

function singleFacetValue(choice: FacetChoice | undefined) {
  return choice && !choice.unset && choice.values.length === 1
    ? choice.values[0]
    : undefined
}

function isOwnerRoleOnly(choice: FacetChoice | undefined) {
  return singleFacetValue(choice) === "owner"
}

function ProjectDirectoryFilters({ values }: { values: ProjectFilterValues }) {
  const navigate = route.useNavigate()
  const scope = useWorkspaceScope()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<ProjectFilterValues>(values)
  const [rangeError, setRangeError] = useState<string>()
  const valuesKey = JSON.stringify({
    activeSince: values.activeSince,
    affiliation: values.affiliation,
    createdFrom: values.createdFrom,
    createdTo: values.createdTo,
    direction: values.direction,
    ...facetSearchFromChoices(
      projectFacetFields,
      facetChoicesFromSearch(projectFacetFields, values)
    ),
    sort: values.sort,
  })

  useEffect(() => {
    setDraft(JSON.parse(valuesKey) as ProjectFilterValues)
  }, [valuesKey])

  const draftFilters = projectDirectoryFilters(draft)
  const applied = projectDirectoryFilters(values)
  const countKey = useDebouncedValue(
    JSON.stringify(draftFilters),
    searchDebounceMs
  )
  const count = useQuery({
    ...projectsQueryOptions(scope, {
      ...(JSON.parse(countKey) as typeof draftFilters),
      includeTotal: true,
      limit: 1,
    }),
    enabled: open,
  })

  const boundsFilters = {
    ...(JSON.parse(countKey) as typeof draftFilters),
    activeSince: undefined,
    includeTotal: false,
    limit: 1,
  }
  const leastActive = useQuery({
    ...projectsQueryOptions(scope, {
      ...boundsFilters,
      direction: "asc",
      sort: "activity",
    }),
    enabled: open,
  })
  const mostActive = useQuery({
    ...projectsQueryOptions(scope, {
      ...boundsFilters,
      direction: "desc",
      sort: "activity",
    }),
    enabled: open,
  })
  const createdBoundsFilters = {
    ...(JSON.parse(countKey) as typeof draftFilters),
    createdFrom: undefined,
    createdTo: undefined,
    includeTotal: false,
    limit: 1,
  }
  const firstCreated = useQuery({
    ...projectsQueryOptions(scope, {
      ...createdBoundsFilters,
      direction: "asc",
      sort: "created",
    }),
    enabled: open,
  })
  const lastCreated = useQuery({
    ...projectsQueryOptions(scope, {
      ...createdBoundsFilters,
      direction: "desc",
      sort: "created",
    }),
    enabled: open,
  })
  const appliedLeadId = singleFacetValue(applied.facets.leadId)
  const lead = useQuery({
    ...personQueryOptions(scope, appliedLeadId ?? ""),
    enabled: Boolean(appliedLeadId),
  })
  const leadName = lead.data ? personDisplayName(lead.data) : undefined

  const active = collectionActiveFilters(
    collectionActiveFilter(
      "role",
      facetChoiceSummary(
        "Role",
        applied.facets.role,
        projectRoleLabel,
        "Not a member"
      )
    ),
    collectionActiveFilter(
      "lead",
      facetChoiceSummary(
        "Lead",
        applied.facets.leadId,
        (value) => (value === appliedLeadId && leadName) || value,
        "No lead"
      )
    ),
    collectionActiveFilter(
      "created",
      dateRangeLabel("Created", {
        from: applied.createdFrom,
        to: applied.createdTo,
      })
    ),
    collectionActiveFilter(
      "active-since",
      dateRangeLabel("Active", { from: values.activeSince })
    )
  )
  const defaults: ProjectFilterValues = {
    direction: values.direction,
    sort: values.sort,
  }

  function updateSearch(next: ProjectFilterValues) {
    const filters = projectDirectoryFilters(next)
    void navigate({
      search: () => ({
        activeSince: filters.activeSince || undefined,
        createdFrom: filters.createdFrom,
        createdTo: filters.createdTo,
        cursor: undefined,
        direction: next.sort ? next.direction : undefined,
        ...facetSearchFromChoices(projectFacetFields, filters.facets),
        sort: next.sort,
      }),
      state: {},
      to: "/projects",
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

  function clear() {
    setRangeError(undefined)
    setDraft(defaults)
    updateSearch(defaults)
  }

  function changeOpen(nextOpen: boolean) {
    setOpen(nextOpen)
    if (nextOpen) setDraft(values)
  }

  function removeFilter(id: string) {
    if (id === "role") {
      updateSearch({
        ...setFacetSearchChoice(projectFacetFields, values, "role", undefined),
        affiliation: undefined,
      })
    } else if (id === "lead") {
      updateSearch(
        setFacetSearchChoice(projectFacetFields, values, "leadId", undefined)
      )
    } else if (id === "created") {
      updateSearch({ ...values, createdFrom: undefined, createdTo: undefined })
    } else if (id === "active-since") {
      updateSearch({ ...values, activeSince: undefined })
    }
  }

  const formId = "project-filters"

  return (
    <CollectionFilterPanel
      activeFilters={active}
      formId={formId}
      onClearFilters={clear}
      onOpenChange={changeOpen}
      onRemoveFilter={removeFilter}
      onReset={() => {
        setRangeError(undefined)
        setDraft(defaults)
      }}
      open={open}
      resetDisabled={JSON.stringify(draft) === JSON.stringify(defaults)}
      resultCount={count.data?.total ?? undefined}
      resultNoun={["project", "projects"]}
      title="Project filters"
    >
      <FilterForm id={formId} onSubmit={apply}>
        <FilterSection title="Membership">
          <ProjectFacetFilter
            enabled={open}
            field="role"
            filters={draftFilters}
            id="project-filter-role"
            label="Role"
            onChange={(selection) =>
              setDraft((current) => ({
                ...setFacetSearchChoice(
                  projectFacetFields,
                  current,
                  "role",
                  selectionFacetChoice(selection)
                ),
                affiliation: undefined,
              }))
            }
            selectedLabel={(() => {
              const role = singleFacetValue(draftFilters.facets.role)
              return role ? projectRoleLabel(role) : undefined
            })()}
            selection={facetChoiceSelection(draftFilters.facets.role)}
          />
          <ProjectFacetFilter
            enabled={open}
            field="lead"
            filters={draftFilters}
            id="project-filter-lead"
            label="Lead"
            onChange={(selection) =>
              setDraft((current) =>
                setFacetSearchChoice(
                  projectFacetFields,
                  current,
                  "leadId",
                  selectionFacetChoice(selection)
                )
              )
            }
            selectedLabel={
              singleFacetValue(draftFilters.facets.leadId) === appliedLeadId
                ? leadName
                : undefined
            }
            selection={facetChoiceSelection(draftFilters.facets.leadId)}
          />
        </FilterSection>
        <FilterSection title="Created">
          <DateRangeFilter
            bounds={{
              earliest: firstCreated.data?.items[0]?.creation_time,
              latest: lastCreated.data?.items[0]?.creation_time,
            }}
            boundsPending={firstCreated.isPending || lastCreated.isPending}
            errors={{ to: rangeError }}
            idPrefix="project-filter-created"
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
        <FilterSection title="Last activity">
          <DateRangeFilter
            bounds={{
              earliest: leastActive.data?.items[0]?.last_activity_at,
              latest: mostActive.data?.items[0]?.last_activity_at,
            }}
            boundsPending={leastActive.isPending || mostActive.isPending}
            idPrefix="project-filter-active"
            mode="since"
            onChange={({ from }) =>
              setDraft((current) => ({ ...current, activeSince: from }))
            }
            value={{ from: draft.activeSince }}
          />
        </FilterSection>
      </FilterForm>
    </CollectionFilterPanel>
  )
}

function resolveProjectRole(
  project: WorkspaceProject,
  accountUserMfid?: string
): string | null {
  return (
    project.role ??
    (accountUserMfid && project.owner?.unique_id === accountUserMfid
      ? "owner"
      : (project.members?.find((m) => m.unique_id === accountUserMfid)?.role ??
        null))
  )
}

function projectCells(
  accountUserMfid: string | undefined
): Record<ProjectColumnId, (project: WorkspaceProject) => ReactNode> {
  const name = (project: WorkspaceProject) =>
    resourceDisplayName("project", project.title, {
      identifier: project.project_id,
      mfid: project.unique_id,
    })
  const notAvailable = <span aria-label="Not available">-</span>
  return {
    name: (project) => (
      <ResourceDirectoryName
        identifier={project.title?.trim() ? project.project_id : null}
        kind="project"
        mfid={project.unique_id}
        name={name(project)}
      />
    ),
    lead: (project) =>
      "status" in project && project.owner ? (
        <PersonLink
          nameStyle="abbreviated"
          person={project.owner}
          presentation="collection"
        />
      ) : (
        notAvailable
      ),
    role: (project) => {
      const role = resolveProjectRole(project, accountUserMfid)
      return role ? <ProjectRoleBadge role={role} /> : notAvailable
    },
    created: (project) => (
      <LocalDateTime
        fallback="-"
        value={"status" in project ? project.creation_time : undefined}
      />
    ),
    activity: (project) => (
      <ActivityTime
        fallback="None yet"
        value={"status" in project ? project.last_activity_at : undefined}
      />
    ),
    mfid: (project) => <MfidText value={project.unique_id} />,
    open: (project) => (
      <ResourceFullPageLink
        kind="project"
        mfid={project.unique_id}
        name={name(project)}
        presentation="table"
      />
    ),
  }
}

function ProjectCollection({
  accountUserMfid,
  affiliation,
  direction = "asc",
  hasActiveFilters,
  hasNextPage,
  isLoadingMore,
  loadMoreError,
  onLoadMore,
  onSortChange,
  projects,
  sort,
  total,
  updating,
}: {
  accountUserMfid?: string
  affiliation?: "owner"
  direction?: SortDirection
  hasActiveFilters: boolean
  hasNextPage: boolean
  isLoadingMore: boolean
  loadMoreError: boolean
  onLoadMore: () => void
  onSortChange: (field: ProjectSortField, direction: SortDirection) => void
  projects: readonly WorkspaceProject[]
  sort?: ProjectSortField
  total: number | null
  updating: boolean
}) {
  const cells = useMemo(() => projectCells(accountUserMfid), [accountUserMfid])
  return (
    <>
      <CollectionUpdateStatus label="projects" updating={updating} />
      <PendingRegion pending={updating} render={<Card />}>
        <CardContent className="px-0">
          <DirectoryCollectionTable
            ariaLabel="Project collection"
            cells={cells}
            direction={direction}
            empty={
              <CollectionEmpty
                cause={hasActiveFilters ? "filters" : undefined}
                description={
                  affiliation ? "You do not lead any projects." : undefined
                }
                noun="projects"
              />
            }
            items={projects}
            layout={projectCollectionLayout}
            onSort={onSortChange}
            sort={sort}
            sortFields={sortFields}
            tableId="projects"
          />
        </CardContent>
      </PendingRegion>
      {projects.length ? (
        <CollectionPagination
          disabled={updating}
          hasNextPage={hasNextPage}
          isError={loadMoreError}
          isLoading={isLoadingMore}
          label="projects"
          loaded={projects.length}
          onLoadMore={onLoadMore}
          total={total}
        />
      ) : null}
    </>
  )
}
