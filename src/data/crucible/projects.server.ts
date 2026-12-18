import "@tanstack/react-start/server-only"

import { compareNullsLast, personSortKey, roleRank } from "./fixture-sort"
import type { components } from "@/generated/crucible-api"
import { parseTimestamp } from "@/lib/format"
import { dayStartUtc } from "@/lib/time-zone"
import { CrucibleResponseError } from "@/server/crucible/request-error.server"
import { viewerTimeZone } from "@/server/crucible/time-zone.server"

import { createCrucibleClient } from "../../server/crucible/client.server"
import { crucibleRequestSignal } from "../../server/crucible/request-signal.server"
import { readWorkspaceConfiguration } from "./workspace-config.server"
import { readWorkspaceFixture } from "./workspace-fixture.server"
import { fixtureEntryCapabilities } from "./entry-capabilities"
import { normalizeScientificMetadata } from "./scientific-metadata"
import type { OwnershipAffiliation } from "./collection-query"
import { createdWithin, creationTimeBounds } from "./creation-time.server"
import { fixtureCursorPage } from "./pagination"
import type { FacetSort, ProjectFacetField, WorkspaceFacetPage } from "./facets"
import {
  facetBuckets,
  fixtureFacetPage,
  resolvedFacetBuckets,
  toWorkspaceFacetPage,
} from "./facets.server"
import type {
  WorkspaceProject,
  WorkspaceProjectPage,
  WorkspaceProjectSort,
  WorkspaceSortDirection,
} from "./workspace-source"
import type { FixtureScenario } from "./fixture-scenarios"
import type { WorkspacePrivilegeMode } from "./privilege-mode"

type Schema<TSchemaName extends keyof components["schemas"]> =
  components["schemas"][TSchemaName]

export type WorkspaceProjectMember = Schema<"AccessGroupMemberRead">
export type WorkspaceProjectMembershipRole = Exclude<
  Schema<"ProjectMembershipRole">,
  "owner"
>

export function toWorkspaceProject(
  project: Schema<"ProjectRead"> | Schema<"ProjectWithLead">
): WorkspaceProject {
  return {
    unique_id: project.unique_id,
    project_id: project.project_id,
    title: project.title,
    organization: project.organization,
    owner: "owner" in project ? (project.owner ?? null) : null,
    role: "role" in project ? (project.role ?? null) : null,
    scientific_metadata:
      "scientific_metadata" in project
        ? normalizeScientificMetadata(project.scientific_metadata)
        : null,
    capabilities: project.capabilities ?? null,
    status: project.status ?? null,
    ...("members" in project && project.members !== undefined
      ? { members: project.members }
      : {}),
    creation_time:
      "creation_time" in project ? project.creation_time : undefined,
    modification_time:
      "modification_time" in project ? project.modification_time : undefined,
    last_activity_at:
      "last_activity_at" in project ? project.last_activity_at : undefined,
  }
}

type ProjectDescriptiveChanges = {
  organization?: string
  project_id?: string
  title?: string | null
}

function fixtureCallerRole(
  project: WorkspaceProject,
  accountMfid: string
): string | null {
  if (project.owner?.unique_id === accountMfid) return "owner"
  const member =
    "members" in project
      ? project.members?.find(
          (candidate) => candidate.unique_id === accountMfid
        )
      : undefined
  return member?.role ?? project.role ?? null
}

export async function readWorkspaceProjects(
  {
    activeSince,
    affiliation,
    createdFrom,
    createdTo,
    cursor,
    direction,
    includeTotal,
    leadId,
    leadIsNull,
    limit,
    memberRef,
    memberRole,
    privilegeMode,
    role,
    roleIsNull,
    scenario,
    sort,
  }: {
    activeSince?: string
    affiliation?: OwnershipAffiliation
    createdFrom?: string
    createdTo?: string
    cursor?: string
    direction?: WorkspaceSortDirection
    includeTotal?: boolean
    leadId?: string
    leadIsNull?: true
    limit: number
    memberRef?: string | readonly string[]
    memberRole?:
      | components["schemas"]["AccessPermission"]
      | components["schemas"]["AccessPermission"][]
    privilegeMode?: WorkspacePrivilegeMode
    role?: components["schemas"]["AccessPermission"]
    roleIsNull?: true
    scenario?: FixtureScenario
    sort?: WorkspaceProjectSort
  },
  requestSignal?: AbortSignal
): Promise<WorkspaceProjectPage> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  const activeSinceTimestamp = activeSince
    ? dayStartUtc(activeSince, viewerTimeZone())
    : undefined
  if (configuration.mode === "fixture") {
    const source = readWorkspaceFixture(scenario, privilegeMode)
    if (source.status === "unavailable") throw new Error(source.reason)
    let projects = source.workspace.projects
    if (memberRef) {
      const matchRefs = Array.isArray(memberRef) ? memberRef : [memberRef]
      const matchRoles = memberRole
        ? Array.isArray(memberRole)
          ? memberRole
          : [memberRole]
        : null
      projects = projects.filter((project) => {
        return matchRefs.every((ref) => {
          const isAccount = ref === source.workspace.account.unique_id
          const member =
            "members" in project
              ? project.members?.find((m) => m.unique_id === ref)
              : undefined
          const effectiveRole =
            member?.role ??
            (project.owner?.unique_id === ref
              ? "owner"
              : isAccount
                ? (project.role ?? null)
                : null)
          if (!effectiveRole) return false
          return (
            !matchRoles ||
            matchRoles.some((candidate) => candidate === effectiveRole)
          )
        })
      })
      if (typeof memberRef === "string") {
        projects = projects.map((project) => {
          const member =
            "members" in project
              ? project.members?.find((m) => m.unique_id === memberRef)
              : undefined
          const resolvedRole =
            member?.role ??
            (project.owner?.unique_id === memberRef
              ? "owner"
              : (project.role ?? null))
          return {
            ...project,
            role: resolvedRole,
          }
        })
      }
    } else if (affiliation) {
      projects = projects.filter(
        (project) =>
          project.owner?.unique_id === source.workspace.account.unique_id
      )
    }
    if (leadId) {
      projects = projects.filter(
        (project) => project.owner?.unique_id === leadId
      )
    }
    const createdBounds = creationTimeBounds({ createdFrom, createdTo })
    projects = projects.filter((project) =>
      createdWithin(
        "creation_time" in project ? project.creation_time : undefined,
        createdBounds
      )
    )
    if (leadIsNull) {
      projects = projects.filter((project) => !project.owner)
    }
    if (role || roleIsNull) {
      projects = projects.filter(
        (project) =>
          fixtureCallerRole(project, source.workspace.account.unique_id) ===
          (roleIsNull ? null : role)
      )
    }
    if (activeSinceTimestamp) {
      projects = projects.filter((project) => {
        const activityTime =
          "last_activity_at" in project ? project.last_activity_at : undefined
        const activity = parseTimestamp(activityTime)?.getTime()
        return (
          activity !== undefined && activity >= Date.parse(activeSinceTimestamp)
        )
      })
    }
    if (sort) {
      const dir = direction === "desc" ? -1 : 1
      projects = [...projects].sort((a, b) => {
        if (sort === "title")
          return dir * (a.title || "").localeCompare(b.title || "")
        if (sort === "project_id")
          return dir * (a.project_id || "").localeCompare(b.project_id || "")
        if (sort === "lead")
          return compareNullsLast(
            personSortKey(a.owner),
            personSortKey(b.owner),
            dir
          )
        if (sort === "role")
          return compareNullsLast(roleRank(a.role), roleRank(b.role), dir)
        if (sort === "created")
          return (
            dir * ((a.creation_time || "") > (b.creation_time || "") ? 1 : -1)
          )
        if (sort === "activity")
          return (
            dir *
            ((a.last_activity_at || "") > (b.last_activity_at || "") ? 1 : -1)
          )
        return (
          dir *
          ((a.modification_time || "") > (b.modification_time || "") ? 1 : -1)
        )
      })
    }
    const page = fixtureCursorPage(projects, { cursor, limit })
    return includeTotal === false ? { ...page, total: null } : page
  }

  const client = createCrucibleClient(configuration, { privilegeMode })
  const memberRefs = memberRef
    ? Array.isArray(memberRef)
      ? [...memberRef]
      : [memberRef]
    : undefined
  const memberRoles = memberRole
    ? Array.isArray(memberRole)
      ? [...memberRole]
      : [memberRole]
    : undefined
  const projectsResult = await client.GET("/projects", {
    params: {
      query: {
        active_since: activeSinceTimestamp,
        ...creationTimeBounds({ createdFrom, createdTo }),
        affiliation: affiliation === "owner" ? [affiliation] : undefined,
        cursor,
        direction: sort ? direction : undefined,
        include_total: includeTotal ?? true,
        lead_is_null: leadIsNull,
        lead_ref: leadId ? [leadId] : undefined,
        limit,
        member_ref: memberRefs,
        member_role: memberRoles,
        role: role ? [role] : undefined,
        role_is_null: roleIsNull,
        sort: sort ?? undefined,
      },
    },
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!projectsResult.data) {
    throw new CrucibleResponseError(projectsResult.response)
  }

  return {
    items: projectsResult.data.items.map(toWorkspaceProject),
    limit: projectsResult.data.limit,
    nextCursor: projectsResult.data.next_cursor ?? null,
    total: projectsResult.data.total ?? null,
  }
}

export async function readWorkspaceUserProjects(
  {
    cursor,
    direction,
    includeTotal,
    limit,
    privilegeMode,
    scenario,
    sort,
    userRef,
  }: {
    cursor?: string
    direction?: WorkspaceSortDirection
    includeTotal?: boolean
    limit: number
    privilegeMode?: WorkspacePrivilegeMode
    scenario?: FixtureScenario
    sort?: WorkspaceProjectSort
    userRef: string
  },
  requestSignal?: AbortSignal
): Promise<WorkspaceProjectPage> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    return readWorkspaceProjects(
      {
        cursor,
        direction,
        includeTotal,
        limit,
        memberRef: userRef,
        privilegeMode,
        scenario,
        sort,
      },
      requestSignal
    )
  }

  const result = await createCrucibleClient(configuration, {
    privilegeMode,
  }).GET("/users/{user_ref}/projects", {
    params: {
      path: { user_ref: userRef },
      query: {
        cursor,
        direction: sort ? direction : undefined,
        include_total: includeTotal ?? true,
        limit,
        sort: sort ?? undefined,
      },
    },
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!result.data)
    throw new CrucibleResponseError(result.response, result.error)

  return {
    items: result.data.items.map(toWorkspaceProject),
    limit: result.data.limit,
    nextCursor: result.data.next_cursor ?? null,
    total: result.data.total ?? null,
  }
}

export async function readWorkspaceProject(
  projectMfid: string,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal,
  projection: "overview" | "summary" = "overview",
  privilegeMode?: WorkspacePrivilegeMode
): Promise<WorkspaceProject | null> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const source = readWorkspaceFixture(scenario)
    if (source.status === "unavailable") throw new Error(source.reason)
    const project = source.workspace.projects.find(
      (candidate) => candidate.unique_id === projectMfid
    )
    if (!project) return null
    return "members" in project && project.members
      ? {
          ...project,
          members: withFixtureMemberCapabilities(
            projectMfid,
            scenario,
            project.members
          ),
        }
      : project
  }

  const client = createCrucibleClient(configuration, { privilegeMode })
  const result = await client.GET("/projects/{project_ref}", {
    params: {
      path: { project_ref: projectMfid },
      query: {
        include_members: projection === "overview",
        include_metadata: projection === "overview",
      },
    },
    signal: crucibleRequestSignal(requestSignal),
  })
  if (result.response.status === 404) return null
  if (!result.data) {
    throw new CrucibleResponseError(result.response, result.error)
  }
  return toWorkspaceProject(result.data)
}

export async function patchWorkspaceProject(
  projectMfid: string,
  changes: ProjectDescriptiveChanges,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceProject> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const source = readWorkspaceFixture(scenario)
    if (source.status === "unavailable") throw new Error(source.reason)
    const project = source.workspace.projects.find(
      (candidate) => candidate.unique_id === projectMfid
    )
    if (!project || !("organization" in project)) {
      throw new CrucibleResponseError(404)
    }
    if (
      changes.project_id &&
      source.workspace.projects.some(
        (candidate) =>
          candidate.unique_id !== projectMfid &&
          candidate.project_id.toLowerCase() ===
            changes.project_id?.toLowerCase()
      )
    ) {
      throw new CrucibleResponseError(409)
    }
    return toWorkspaceProject({
      proposal_sync: false,
      resource_type: "project",
      ...project,
      ...changes,
    })
  }

  const client = createCrucibleClient(configuration)
  const result = await client.PATCH("/projects/{project_ref}", {
    body: changes,
    params: { path: { project_ref: projectMfid } },
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!result.data) {
    throw new CrucibleResponseError(result.response, result.error)
  }
  return toWorkspaceProject(result.data)
}

export async function checkWorkspaceProjectIdExactMatch(
  projectId: string,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<boolean> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const source = readWorkspaceFixture(scenario)
    if (source.status === "unavailable") throw new Error(source.reason)
    return source.workspace.projects.some(
      (project) => project.project_id.toLowerCase() === projectId.toLowerCase()
    )
  }

  const client = createCrucibleClient(configuration)
  const result = await client.GET("/projects", {
    params: { query: { limit: 1, project_id: projectId } },
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!result.data)
    throw new CrucibleResponseError(result.response, result.error)
  return result.data.items.length > 0
}

function fixtureProjectMembers(
  projectMfid: string,
  scenario: FixtureScenario | undefined
): WorkspaceProjectMember[] {
  const source = readWorkspaceFixture(scenario)
  if (source.status === "unavailable") throw new Error(source.reason)
  const project = source.workspace.projects.find(
    (candidate) => candidate.unique_id === projectMfid
  )
  if (!project) throw new CrucibleResponseError(404)
  return "members" in project && project.members ? [...project.members] : []
}

function withFixtureMemberCapabilities(
  projectMfid: string,
  scenario: FixtureScenario | undefined,
  members: readonly WorkspaceProjectMember[]
): WorkspaceProjectMember[] {
  const source = readWorkspaceFixture(scenario)
  if (source.status === "unavailable") throw new Error(source.reason)
  const project = source.workspace.projects.find(
    (candidate) => candidate.unique_id === projectMfid
  )
  const maxGrantRole = project?.capabilities?.max_grant_role
  return members.map((member) => ({
    ...member,
    capabilities: fixtureEntryCapabilities({
      maxGrantRole,
      role: member.role,
      self: member.unique_id === source.workspace.account.unique_id,
      serviceAccount: member.is_service_account === true,
    }),
  }))
}

function fixtureMemberForUser(
  userId: string,
  role: WorkspaceProjectMembershipRole,
  scenario: FixtureScenario | undefined
): WorkspaceProjectMember {
  const source = readWorkspaceFixture(scenario)
  if (source.status === "unavailable") throw new Error(source.reason)
  const person = source.workspace.people.find(
    (candidate) => candidate.unique_id === userId
  )
  return {
    first_name: person?.first_name ?? "Fixture",
    is_service_account: false,
    last_name: person?.last_name ?? "Member",
    role,
    unique_id: userId,
    username: person?.username ?? userId,
  }
}

export async function addWorkspaceProjectMember(
  projectMfid: string,
  userId: string,
  role: WorkspaceProjectMembershipRole,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceProjectMember[]> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const members = fixtureProjectMembers(projectMfid, scenario)
    const existingMember = members.find((member) => member.unique_id === userId)
    if (existingMember) {
      if (existingMember.role !== role) throw new CrucibleResponseError(409)
      return withFixtureMemberCapabilities(projectMfid, scenario, members)
    }
    return withFixtureMemberCapabilities(projectMfid, scenario, [
      ...members,
      fixtureMemberForUser(userId, role, scenario),
    ])
  }

  const client = createCrucibleClient(configuration)
  const result = await client.POST("/projects/{project_ref}/users/{user_ref}", {
    params: {
      path: { project_ref: projectMfid, user_ref: userId },
      query: { role },
    },
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!result.data) {
    throw new CrucibleResponseError(result.response, result.error)
  }
  return result.data
}

export async function updateWorkspaceProjectMemberRole(
  projectMfid: string,
  userId: string,
  role: WorkspaceProjectMembershipRole,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceProjectMember[]> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const members = fixtureProjectMembers(projectMfid, scenario)
    if (
      members.some(
        (member) => member.unique_id === userId && member.role === "owner"
      )
    ) {
      throw new CrucibleResponseError(403)
    }
    if (!members.some((member) => member.unique_id === userId)) {
      throw new CrucibleResponseError(404)
    }
    return withFixtureMemberCapabilities(
      projectMfid,
      scenario,
      members.map((member) =>
        member.unique_id === userId ? { ...member, role } : member
      )
    )
  }

  const client = createCrucibleClient(configuration)
  const result = await client.PATCH(
    "/projects/{project_ref}/users/{user_ref}",
    {
      params: {
        path: { project_ref: projectMfid, user_ref: userId },
        query: { role },
      },
      signal: crucibleRequestSignal(requestSignal),
    }
  )
  if (!result.data) {
    throw new CrucibleResponseError(result.response, result.error)
  }
  return result.data
}

export async function removeWorkspaceProjectMember(
  projectMfid: string,
  userId: string,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceProjectMember[]> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const members = fixtureProjectMembers(projectMfid, scenario)
    const member = members.find((candidate) => candidate.unique_id === userId)
    if (!member) throw new CrucibleResponseError(404)
    if (member.role === "owner") throw new CrucibleResponseError(403)
    return withFixtureMemberCapabilities(
      projectMfid,
      scenario,
      members.filter((candidate) => candidate.unique_id !== userId)
    )
  }

  const client = createCrucibleClient(configuration)
  const result = await client.DELETE(
    "/projects/{project_ref}/users/{user_ref}",
    {
      params: { path: { project_ref: projectMfid, user_ref: userId } },
      signal: crucibleRequestSignal(requestSignal),
    }
  )
  if (!result.data) {
    throw new CrucibleResponseError(result.response, result.error)
  }
  return result.data
}

export async function readWorkspaceProjectFacets(
  input: {
    activeSince?: string
    affiliation?: OwnershipAffiliation
    createdFrom?: string
    createdTo?: string
    cursor?: string
    direction?: WorkspaceSortDirection
    facetQuery?: string
    field: ProjectFacetField
    leadId?: string
    leadIsNull?: true
    limit: number
    privilegeMode?: WorkspacePrivilegeMode
    role?: components["schemas"]["AccessPermission"]
    roleIsNull?: true
    scenario?: FixtureScenario
    sort?: FacetSort
  },
  requestSignal?: AbortSignal
): Promise<WorkspaceFacetPage> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const source = readWorkspaceFixture(input.scenario, input.privilegeMode)
    if (source.status === "unavailable") throw new Error(source.reason)
    const { items: projects } = await readWorkspaceProjects({
      activeSince: input.activeSince,
      affiliation: input.affiliation,
      createdFrom: input.createdFrom,
      createdTo: input.createdTo,
      includeTotal: false,
      leadId: input.field === "lead" ? undefined : input.leadId,
      leadIsNull: input.field === "lead" ? undefined : input.leadIsNull,
      limit: source.workspace.projects.length || 1,
      privilegeMode: input.privilegeMode,
      role: input.field === "role" ? undefined : input.role,
      roleIsNull: input.field === "role" ? undefined : input.roleIsNull,
      scenario: input.scenario,
    })
    const accountMfid = source.workspace.account.unique_id
    const buckets =
      input.field === "lead"
        ? resolvedFacetBuckets(
            projects,
            (project) => project.owner?.unique_id,
            (project) => project.owner,
            "lead"
          )
        : facetBuckets(
            projects.map((project) => fixtureCallerRole(project, accountMfid))
          )
    return fixtureFacetPage(buckets, input, input.field)
  }

  const result = await createCrucibleClient(configuration, {
    privilegeMode: input.privilegeMode,
  }).GET("/projects/facets", {
    params: {
      query: {
        active_since: input.activeSince
          ? dayStartUtc(input.activeSince, viewerTimeZone())
          : undefined,
        affiliation:
          input.affiliation === "owner" ? [input.affiliation] : undefined,
        ...creationTimeBounds(input),
        cursor: input.cursor,
        direction: input.direction,
        facet_query: input.facetQuery,
        field: input.field,
        lead_is_null: input.leadIsNull,
        lead_ref: input.leadId ? [input.leadId] : undefined,
        limit: input.limit,
        role: input.role ? [input.role] : undefined,
        role_is_null: input.roleIsNull,
        sort: input.sort,
      },
    },
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!result.data) {
    throw new CrucibleResponseError(result.response, result.error)
  }
  return toWorkspaceFacetPage(result.data, input.field)
}
