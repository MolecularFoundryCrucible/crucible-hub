import type { FacetChoice } from "./facet-fields"
import type { WorkspacePrivilegeMode } from "./privilege-mode"
import type { WorkspaceWorkerKind } from "./workspace-source"

export type IdentityScope = readonly [
  "crucible",
  serverId: string,
  accountMfid: string,
  privilegeMode: WorkspacePrivilegeMode,
]

export function privilegeModeFromScope(scope: IdentityScope) {
  return scope[3]
}

export type ListFilters = Readonly<
  Record<
    string,
    | boolean
    | number
    | string
    | null
    | undefined
    | readonly string[]
    | Readonly<Partial<Record<string, FacetChoice>>>
  >
>

function normalizeFilters(filters: ListFilters) {
  return Object.fromEntries(
    Object.entries(filters)
      .filter(([, value]) => value !== null && value !== undefined)
      .sort(([left], [right]) => left.localeCompare(right))
  )
}

export function identityScope(
  serverId: string,
  accountMfid: string,
  privilegeMode: WorkspacePrivilegeMode = "normal"
): IdentityScope {
  return ["crucible", serverId, accountMfid, privilegeMode]
}

export function sameAccountKey(
  left: readonly unknown[],
  right: readonly unknown[]
) {
  return left[0] === right[0] && left[1] === right[1] && left[2] === right[2]
}

export function identityScopeWithPrivilegeMode(
  scope: IdentityScope,
  privilegeMode: WorkspacePrivilegeMode
): IdentityScope {
  return [scope[0], scope[1], scope[2], privilegeMode]
}

export const crucibleKeys = {
  accountProfile: (scope: IdentityScope) =>
    [...scope, "account", "profile"] as const,
  accountApiKeys: (scope: IdentityScope, state: string) =>
    [...scope, "account", "api-keys", state] as const,
  accountApiKeyQueries: (scope: IdentityScope) =>
    [...scope, "account", "api-keys"] as const,
  accountSessions: (scope: IdentityScope) =>
    [...scope, "account", "sessions"] as const,
  accountAuthEvents: (scope: IdentityScope) =>
    [...scope, "account", "auth-events"] as const,
  accountIdentities: (scope: IdentityScope) =>
    [...scope, "account", "identities"] as const,
  signInMethods: (scope: IdentityScope) =>
    [...scope, "account", "sign-in-methods"] as const,
  accountPreferences: (scope: IdentityScope) =>
    [...scope.slice(0, 3), "account", "preferences"] as const,
  recentResources: (scope: IdentityScope) =>
    [...scope, "account", "recent-resources"] as const,
  projectQueries: (scope: IdentityScope) => [...scope, "projects"] as const,
  projects: (scope: IdentityScope, filters: ListFilters) =>
    [...scope, "projects", "list", normalizeFilters(filters)] as const,
  projectCursorChain: (scope: IdentityScope, filters: ListFilters) =>
    [
      ...scope,
      "projects",
      "list",
      "cursor-chain",
      normalizeFilters(filters),
    ] as const,
  projectFacets: (scope: IdentityScope, filters: ListFilters) =>
    [
      ...scope,
      "projects",
      "list",
      "facets",
      normalizeFilters(filters),
    ] as const,
  userProjects: (scope: IdentityScope, userRef: string, filters: ListFilters) =>
    [...scope, "projects", "user", userRef, normalizeFilters(filters)] as const,
  projectLists: (scope: IdentityScope) =>
    [...scope, "projects", "list"] as const,
  project: (scope: IdentityScope, projectMfid: string) =>
    [...scope, "projects", "detail", projectMfid] as const,
  projectSummary: (scope: IdentityScope, projectMfid: string) =>
    [...scope, "projects", "detail", projectMfid, "summary"] as const,
  sampleQueries: (scope: IdentityScope) => [...scope, "samples"] as const,
  person: (scope: IdentityScope, personId: string) =>
    [...scope, "people", "detail", personId] as const,
  serviceAccountAdminQueries: (scope: IdentityScope) =>
    [...scope, "admin", "service-accounts"] as const,
  serviceAccountLists: (scope: IdentityScope) =>
    [...scope, "admin", "service-accounts", "list"] as const,
  serviceAccountCursorChain: (scope: IdentityScope, filters: ListFilters) =>
    [
      ...scope,
      "admin",
      "service-accounts",
      "list",
      "cursor-chain",
      normalizeFilters(filters),
    ] as const,
  serviceAccountAdmin: (scope: IdentityScope, serviceAccountMfid: string) =>
    [
      ...scope,
      "admin",
      "service-accounts",
      "detail",
      serviceAccountMfid,
    ] as const,
  userAdminQueries: (scope: IdentityScope) =>
    [...scope, "admin", "users"] as const,
  userAdminLists: (scope: IdentityScope) =>
    [...scope, "admin", "users", "list"] as const,
  userAdminCursorChain: (scope: IdentityScope, filters: ListFilters) =>
    [
      ...scope,
      "admin",
      "users",
      "list",
      "cursor-chain",
      normalizeFilters(filters),
    ] as const,
  userAdminDetail: (scope: IdentityScope, userId: string) =>
    [...scope, "admin", "users", "detail", userId] as const,
  userApiKeys: (scope: IdentityScope, userId: string, state: string) =>
    [...scope, "admin", "users", "api-keys", userId, state] as const,
  userApiKeyQueries: (scope: IdentityScope, userId: string) =>
    [...scope, "admin", "users", "api-keys", userId] as const,
  userSessions: (scope: IdentityScope, userId: string) =>
    [...scope, "admin", "users", "sessions", userId] as const,
  userAuthEvents: (scope: IdentityScope, userId: string) =>
    [...scope, "admin", "users", "auth-events", userId] as const,
  userIdentities: (scope: IdentityScope, userId: string) =>
    [...scope, "admin", "users", "identities", userId] as const,
  pendingUsers: (scope: IdentityScope) =>
    [...scope, "admin", "users", "pending"] as const,
  deletionRequestQueries: (scope: IdentityScope) =>
    [...scope, "deletion-requests"] as const,
  deletionRequests: (scope: IdentityScope, filters: ListFilters) =>
    [...scope, "deletion-requests", "list", normalizeFilters(filters)] as const,
  deletionAudit: (scope: IdentityScope, filters: ListFilters) =>
    [...scope, "deletion-audit", "list", normalizeFilters(filters)] as const,
  deletionAuditQueries: (scope: IdentityScope) =>
    [...scope, "deletion-audit"] as const,
  samples: (scope: IdentityScope, filters: ListFilters) =>
    [...scope, "samples", "list", normalizeFilters(filters)] as const,
  sampleCursorChain: (scope: IdentityScope, filters: ListFilters) =>
    [
      ...scope,
      "samples",
      "list",
      "cursor-chain",
      normalizeFilters(filters),
    ] as const,
  sampleAnchor: (scope: IdentityScope, filters: ListFilters) =>
    [...scope, "samples", "list", "anchor", normalizeFilters(filters)] as const,
  sampleLists: (scope: IdentityScope) => [...scope, "samples", "list"] as const,
  sampleFacets: (scope: IdentityScope, filters: ListFilters) =>
    [...scope, "samples", "list", "facets", normalizeFilters(filters)] as const,
  datasets: (scope: IdentityScope, filters: ListFilters) =>
    [...scope, "datasets", "list", normalizeFilters(filters)] as const,
  datasetCursorChain: (scope: IdentityScope, filters: ListFilters) =>
    [
      ...scope,
      "datasets",
      "list",
      "cursor-chain",
      normalizeFilters(filters),
    ] as const,
  datasetAnchor: (scope: IdentityScope, filters: ListFilters) =>
    [
      ...scope,
      "datasets",
      "list",
      "anchor",
      normalizeFilters(filters),
    ] as const,
  datasetLists: (scope: IdentityScope) =>
    [...scope, "datasets", "list"] as const,
  datasetFacets: (scope: IdentityScope, filters: ListFilters) =>
    [
      ...scope,
      "datasets",
      "list",
      "facets",
      normalizeFilters(filters),
    ] as const,
  datasetQueries: (scope: IdentityScope) => [...scope, "datasets"] as const,
  instrumentQueries: (scope: IdentityScope) =>
    [...scope, "instruments"] as const,
  instruments: (scope: IdentityScope, filters: ListFilters) =>
    [...scope, "instruments", "list", normalizeFilters(filters)] as const,
  instrumentCursorChain: (scope: IdentityScope, filters: ListFilters) =>
    [
      ...scope,
      "instruments",
      "list",
      "cursor-chain",
      normalizeFilters(filters),
    ] as const,
  instrumentFacets: (scope: IdentityScope, filters: ListFilters) =>
    [
      ...scope,
      "instruments",
      "list",
      "facets",
      normalizeFilters(filters),
    ] as const,
  instrumentLists: (scope: IdentityScope) =>
    [...scope, "instruments", "list"] as const,
  instrumentMembers: (scope: IdentityScope, instrumentMfid: string) =>
    [...scope, "instruments", "members", instrumentMfid] as const,
  instrumentOperators: (scope: IdentityScope, instrumentMfid: string) =>
    [...scope, "instruments", "operators", instrumentMfid] as const,
  resourceQueries: (scope: IdentityScope) => [...scope, "resources"] as const,
  resourceDetails: (scope: IdentityScope, resourceMfid?: string) =>
    resourceMfid
      ? ([...scope, "resources", "detail", resourceMfid] as const)
      : ([...scope, "resources", "detail"] as const),
  resource: (scope: IdentityScope, resourceMfid: string, detailShape: string) =>
    [...scope, "resources", "detail", resourceMfid, detailShape] as const,
  resourceGraphs: (scope: IdentityScope, resourceMfid?: string) =>
    resourceMfid
      ? ([...scope, "resources", "graph", resourceMfid] as const)
      : ([...scope, "resources", "graph"] as const),
  resourceGraph: (
    scope: IdentityScope,
    resourceMfid: string,
    request: ListFilters = {}
  ) =>
    [
      ...crucibleKeys.resourceGraphs(scope, resourceMfid),
      normalizeFilters(request),
    ] as const,
  resourceAccess: (scope: IdentityScope, resourceMfid: string) =>
    [...scope, "resources", "access", resourceMfid] as const,
  datasetFiles: (scope: IdentityScope, datasetMfid: string) =>
    [...scope, "datasets", "files", datasetMfid] as const,
  datasetIngestionRequests: (scope: IdentityScope, datasetMfid: string) =>
    [...scope, "datasets", "ingestion-requests", datasetMfid] as const,
  datasetPostprocessingRuns: (scope: IdentityScope, datasetMfid: string) =>
    [...scope, "datasets", "postprocessing-runs", datasetMfid] as const,
  pipelines: (scope: IdentityScope) => [...scope, "pipelines"] as const,
  joinRequestQueries: (scope: IdentityScope) =>
    [...scope, "join-requests"] as const,
  joinRequests: (scope: IdentityScope, filters: ListFilters) =>
    [...scope, "join-requests", normalizeFilters(filters)] as const,
  ingestors: (scope: IdentityScope) =>
    [...scope, "ingestion", "ingestors"] as const,
  stores: (scope: IdentityScope) => [...scope, "storage", "stores"] as const,
  workersAll: (scope: IdentityScope) => [...scope, "workers"] as const,
  workers: (scope: IdentityScope, kind: WorkspaceWorkerKind) =>
    [...scope, "workers", "list", kind] as const,
  workerDeployment: (scope: IdentityScope, name: string) =>
    [...scope, "workers", "deployment", name] as const,
  resourceSettings: (scope: IdentityScope, mfid: string) =>
    [...scope, "resources", "settings", mfid] as const,
  resourceMetadata: (scope: IdentityScope, mfid: string) =>
    [...scope, "resources", "metadata", mfid] as const,
  datasetDeletedFiles: (scope: IdentityScope, datasetMfid: string) =>
    [...scope, "datasets", "deleted-files", datasetMfid] as const,
  datasetThumbnails: (scope: IdentityScope, datasetMfid: string) =>
    [...scope, "datasets", "thumbnails", datasetMfid] as const,
  datasetThumbnailPreviews: (
    scope: IdentityScope,
    datasetMfids: readonly string[]
  ) =>
    [
      ...scope,
      "datasets",
      "thumbnail-previews",
      [...datasetMfids].sort(),
    ] as const,
  datasetThumbnailPreviewLists: (scope: IdentityScope) =>
    [...scope, "datasets", "thumbnail-previews"] as const,
  search: (scope: IdentityScope, filters: ListFilters) =>
    [...scope, "search", normalizeFilters(filters)] as const,
  searches: (scope: IdentityScope) => [...scope, "search"] as const,
  systemStatus: () => ["crucible", "system-status"] as const,
  printers: (scope: IdentityScope) => [...scope, "printers"] as const,
}
