import {
  normalizeFacetChoices,
  projectFacetFields,
  withoutFacetField,
} from "./facet-fields"
import type { ProjectFacetChoices } from "./facet-fields"
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query"

import type { OwnershipAffiliation } from "./collection-query"
import type { IdentityScope } from "./query-keys"
import { crucibleKeys, privilegeModeFromScope } from "./query-keys"
import {
  getWorkspaceProject,
  getWorkspaceProjectFacets,
  getWorkspaceProjects,
  getWorkspaceUserProjects,
} from "./projects.functions"
import { fixtureScenarioFromScope } from "./fixture-scenarios"
import type { FacetOrdering, ProjectFacetField } from "./facets"
import { identityScopedPreviousData, sameKindPreviousData } from "./pagination"
import { unwrapHubResult } from "./result"
import type {
  WorkspaceProject,
  WorkspaceProjectSort,
  WorkspaceSortDirection,
  WorkspaceAccessPermission,
  WorkspaceResourceDetail,
} from "./workspace-source"

export const projectPageLimit = 100

export function userProjectsQueryOptions(
  scope: IdentityScope,
  userRef: string,
  filters: {
    direction?: WorkspaceSortDirection
    limit: number
    sort?: WorkspaceProjectSort
  }
) {
  return queryOptions({
    queryKey: crucibleKeys.userProjects(scope, userRef, filters),
    queryFn: async ({ signal }) =>
      unwrapHubResult(
        await getWorkspaceUserProjects({
          data: {
            ...filters,
            privilegeMode: privilegeModeFromScope(scope),
            scenario: fixtureScenarioFromScope(scope),
            userRef,
          },
          signal,
        })
      ),
    placeholderData: (previousData, previousQuery) =>
      identityScopedPreviousData(scope, previousData, previousQuery) !==
        undefined && previousQuery?.queryKey[6] === userRef
        ? previousData
        : undefined,
  })
}

export function projectsQueryOptions(
  scope: IdentityScope,
  filters: {
    activeSince?: string
    affiliation?: OwnershipAffiliation
    createdFrom?: string
    createdTo?: string
    cursor?: string
    direction?: WorkspaceSortDirection
    facets?: ProjectFacetChoices
    includeTotal?: boolean
    limit: number
    memberRef?: string | readonly string[]
    memberRole?:
      WorkspaceAccessPermission | readonly WorkspaceAccessPermission[]
    sort?: WorkspaceProjectSort
  }
) {
  return queryOptions({
    queryKey: crucibleKeys.projects(scope, {
      ...filters,
      facets: normalizeFacetChoices(projectFacetFields, filters.facets),
      includeTotal: filters.includeTotal ?? true,
    }),
    queryFn: async ({ signal }) =>
      unwrapHubResult(
        await getWorkspaceProjects({
          data: {
            ...filters,
            memberRef:
              typeof filters.memberRef === "string"
                ? filters.memberRef
                : filters.memberRef
                  ? [...filters.memberRef]
                  : undefined,
            memberRole:
              typeof filters.memberRole === "string"
                ? filters.memberRole
                : filters.memberRole
                  ? [...filters.memberRole]
                  : undefined,
            privilegeMode: privilegeModeFromScope(scope),
            scenario: fixtureScenarioFromScope(scope),
          },
          signal,
        })
      ),
    placeholderData: (previousData, previousQuery) =>
      identityScopedPreviousData(scope, previousData, previousQuery),
  })
}

export function projectsCursorQueryOptions(
  scope: IdentityScope,
  filters: {
    activeSince?: string
    affiliation?: OwnershipAffiliation
    createdFrom?: string
    createdTo?: string
    cursor?: string
    direction?: WorkspaceSortDirection
    facets?: ProjectFacetChoices
    includeTotal?: boolean
    limit: number
    memberRef?: string | readonly string[]
    memberRole?:
      WorkspaceAccessPermission | readonly WorkspaceAccessPermission[]
    sort?: WorkspaceProjectSort
  }
) {
  const scenario = fixtureScenarioFromScope(scope)
  return infiniteQueryOptions({
    initialPageParam: filters.cursor,
    queryKey: crucibleKeys.projectCursorChain(scope, {
      activeSince: filters.activeSince,
      affiliation: filters.affiliation,
      createdFrom: filters.createdFrom,
      createdTo: filters.createdTo,
      direction: filters.direction,
      includeTotal: filters.includeTotal ?? true,
      facets: normalizeFacetChoices(projectFacetFields, filters.facets),
      initialCursor: filters.cursor ?? null,
      limit: filters.limit,
      memberRef: filters.memberRef,
      memberRole: filters.memberRole,
      sort: filters.sort,
    }),
    queryFn: async ({ pageParam, signal }) =>
      unwrapHubResult(
        await getWorkspaceProjects({
          data: {
            activeSince: filters.activeSince,
            affiliation: filters.affiliation,
            createdFrom: filters.createdFrom,
            createdTo: filters.createdTo,
            cursor: pageParam,
            direction: filters.direction,
            facets: normalizeFacetChoices(projectFacetFields, filters.facets),
            includeTotal: filters.includeTotal,
            limit: filters.limit,
            memberRef:
              typeof filters.memberRef === "string"
                ? filters.memberRef
                : filters.memberRef
                  ? [...filters.memberRef]
                  : undefined,
            memberRole:
              typeof filters.memberRole === "string"
                ? filters.memberRole
                : filters.memberRole
                  ? [...filters.memberRole]
                  : undefined,
            privilegeMode: privilegeModeFromScope(scope),
            scenario,
            sort: filters.sort,
          },
          signal,
        })
      ),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    placeholderData: (previousData, previousQuery) =>
      identityScopedPreviousData(scope, previousData, previousQuery),
    ...(scenario ? { retry: false } : {}),
  })
}

export function projectQueryOptions(scope: IdentityScope, projectMfid: string) {
  return queryOptions({
    queryKey: crucibleKeys.project(scope, projectMfid),
    queryFn: async ({ signal }) =>
      unwrapHubResult(
        await getWorkspaceProject({
          data: {
            projection: "overview",
            privilegeMode: privilegeModeFromScope(scope),
            projectMfid,
            scenario: fixtureScenarioFromScope(scope),
          },
          signal,
        })
      ),
  })
}

export function projectSummaryQueryOptions(
  scope: IdentityScope,
  projectMfid: string
) {
  return queryOptions({
    queryKey: crucibleKeys.projectSummary(scope, projectMfid),
    queryFn: async ({ client, signal }) => {
      const cachedDetail = client.getQueryData<WorkspaceProject | null>(
        crucibleKeys.project(scope, projectMfid)
      )
      if (cachedDetail !== undefined) {
        return client.fetchQuery(projectQueryOptions(scope, projectMfid))
      }
      return unwrapHubResult(
        await getWorkspaceProject({
          data: {
            projection: "summary",
            privilegeMode: privilegeModeFromScope(scope),
            projectMfid,
            scenario: fixtureScenarioFromScope(scope),
          },
          signal,
        })
      )
    },
  })
}

/** A project read with its members, in the shape the preview panel shows. */
export function projectResourceDetail(
  project: WorkspaceProject
): WorkspaceResourceDetail {
  return {
    capabilities: project.capabilities,
    creation_time: project.creation_time ?? null,
    kind: "project",
    modification_time: project.modification_time ?? null,
    name: project.title ?? project.project_id,
    organization: project.organization,
    owner: project.owner,
    project_id: project.project_id,
    role: project.role ?? null,
    scientific_metadata: project.scientific_metadata,
    status: project.status,
    unique_id: project.unique_id,
  }
}

export type ProjectFacetFilters = {
  activeSince?: string
  affiliation?: OwnershipAffiliation
  createdFrom?: string
  createdTo?: string
  facets?: ProjectFacetChoices
}

export function projectFacetQueryOptions(
  scope: IdentityScope,
  field: ProjectFacetField,
  filters: ProjectFacetFilters,
  ordering: FacetOrdering,
  facetQuery?: string
) {
  const context = {
    ...filters,
    facets: normalizeFacetChoices(
      projectFacetFields,
      withoutFacetField(projectFacetFields, filters.facets, field)
    ),
  }
  return infiniteQueryOptions({
    initialPageParam: undefined as string | undefined,
    queryKey: crucibleKeys.projectFacets(scope, {
      ...context,
      facetDirection: ordering.direction,
      facetQuery,
      facetSort: ordering.sort,
      field,
    }),
    queryFn: async ({ pageParam, signal }) =>
      unwrapHubResult(
        await getWorkspaceProjectFacets({
          data: {
            ...context,
            cursor: pageParam,
            direction: ordering.direction,
            facetQuery,
            field,
            limit: projectPageLimit,
            privilegeMode: privilegeModeFromScope(scope),
            scenario: fixtureScenarioFromScope(scope),
            sort: ordering.sort,
          },
          signal,
        })
      ),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    placeholderData: (previousData, previousQuery) =>
      sameKindPreviousData(scope, { field }, previousData, previousQuery),
  })
}
