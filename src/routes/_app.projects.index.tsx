import { createFileRoute } from "@tanstack/react-router"
import {
  facetChoicesFromSearch,
  facetSearchFromChoices,
} from "@/data/crucible/facet-filter-search"
import { projectFacetFields } from "@/data/crucible/facet-fields"
import { defaultDirectoryOrdering } from "@/data/crucible/preferences"
import {
  projectPageLimit,
  projectsCursorQueryOptions,
} from "@/data/crucible/projects.queries"
import { prefetchInfiniteQueryWithReadableCache } from "@/data/query-prefetch"
import { loadDefaultSort } from "@/features/preferences/data-group-by"
import {
  ProjectsRoutePending,
  ProjectsPage,
} from "@/features/projects/projects-page"
import {
  projectDirectoryFilters,
  projectSearchSchema,
} from "@/features/projects/projects-search"

export const Route = createFileRoute("/_app/projects/")({
  head: () => ({ meta: [{ title: "Projects | Crucible Hub" }] }),
  validateSearch: projectSearchSchema,
  loaderDeps: ({ search }) => ({
    activeSince: search.activeSince,
    affiliation: search.affiliation,
    createdFrom: search.createdFrom,
    createdTo: search.createdTo,
    cursor: search.cursor,
    direction: search.direction,
    ...facetSearchFromChoices(
      projectFacetFields,
      facetChoicesFromSearch(projectFacetFields, search)
    ),
    sort: search.sort,
  }),
  loader: async ({ cause, context, deps, parentMatchPromise }) => {
    const source = (await parentMatchPromise).loaderData
    if (!source || source.status === "unavailable") return

    const defaultSort = await loadDefaultSort(context.queryClient, source.scope)
    const preferredSort = defaultSort?.projects ?? defaultDirectoryOrdering
    const effectiveSort = deps.sort ?? preferredSort.sort
    const effectiveDirection =
      deps.direction ?? (deps.sort ? undefined : preferredSort.direction)
    const apiSort = effectiveSort === "name" ? "title" : effectiveSort

    const options = projectsCursorQueryOptions(source.scope, {
      ...projectDirectoryFilters(deps),
      cursor: deps.cursor,
      direction: effectiveDirection,
      includeTotal: true,
      limit: projectPageLimit,
      sort: apiSort,
    })
    const request = prefetchInfiniteQueryWithReadableCache(
      context.queryClient,
      options
    )
    if (cause !== "stay" && request) {
      await request
    }
    return { defaultSort }
  },
  pendingComponent: ProjectsRoutePending,
  staleTime: Infinity,
  component: ProjectsPage,
})
