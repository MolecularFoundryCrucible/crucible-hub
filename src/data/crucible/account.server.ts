import "@tanstack/react-start/server-only"

import { CrucibleResponseError } from "@/server/crucible/request-error.server"
import { readGlobalPrivilegeMode } from "@/server/crucible/privilege-mode.server"

import { createCrucibleClient } from "../../server/crucible/client.server"
import { crucibleRequestSignal } from "../../server/crucible/request-signal.server"
import { readWorkspaceConfiguration } from "./workspace-config.server"
import { readWorkspaceFixture } from "./workspace-fixture.server"
import type {
  WorkspaceAccount,
  WorkspaceAccountProfileUpdate,
  WorkspaceProjectSyncResult,
} from "./workspace-source"
import type { FixtureScenario } from "./fixture-scenarios"
import type { WorkspacePrivilegeMode } from "./privilege-mode"

export async function readWorkspaceAccount(
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal,
  privilegeMode?: WorkspacePrivilegeMode
): Promise<WorkspaceAccount> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const source = readWorkspaceFixture(
      scenario,
      privilegeMode ?? readGlobalPrivilegeMode()
    )
    if (source.status === "unavailable") throw new Error(source.reason)
    return {
      ...source.workspace.account,
      last_active_at:
        source.workspace.account.last_active_at ??
        source.workspace.referenceTime,
    }
  }

  const client = createCrucibleClient(configuration, {
    privilegeMode,
    elevationProbe: privilegeMode === "elevated",
  })
  const result = await client.GET("/account/profile", {
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!result.data) {
    throw new CrucibleResponseError(result.response, result.error)
  }

  return toWorkspaceAccount(result.data)
}

export async function patchWorkspaceAccount(
  changes: WorkspaceAccountProfileUpdate,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceAccount> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const source = readWorkspaceFixture(scenario, readGlobalPrivilegeMode())
    if (source.status === "unavailable") throw new Error(source.reason)
    return {
      ...source.workspace.account,
      last_active_at:
        source.workspace.account.last_active_at ??
        source.workspace.referenceTime,
      ...changes,
      first_name: changes.first_name ?? source.workspace.account.first_name,
      last_name: changes.last_name ?? source.workspace.account.last_name,
    }
  }

  const client = createCrucibleClient(configuration)
  const result = await client.PATCH("/account/profile", {
    body: changes,
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!result.data) {
    throw new CrucibleResponseError(result.response, result.error)
  }
  const account = await readWorkspaceAccount(scenario, requestSignal)
  return account
}

export async function syncWorkspaceAccountProjects(
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceProjectSyncResult> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const source = readWorkspaceFixture(scenario, readGlobalPrivilegeMode())
    if (source.status === "unavailable") throw new Error(source.reason)
    return {
      orcid: source.workspace.account.orcid ?? null,
      projectsAdded: [],
      projectsAlreadyMember: source.workspace.projects.map(
        (project) => project.project_id
      ),
      projectsNotFound: [],
    }
  }

  const client = createCrucibleClient(configuration)
  const result = await client.POST("/account/sync-projects", {
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!result.data) {
    throw new CrucibleResponseError(result.response, result.error)
  }
  return {
    orcid: result.data.orcid ?? null,
    projectsAdded: result.data.projects_added,
    projectsAlreadyMember: result.data.projects_already_member,
    projectsNotFound: result.data.projects_not_found,
  }
}

export async function checkWorkspaceUsernameExactMatch(
  username: string,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<boolean> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const source = readWorkspaceFixture(scenario, readGlobalPrivilegeMode())
    if (source.status === "unavailable") throw new Error(source.reason)
    return (
      source.workspace.account.username?.toLowerCase() ===
        username.toLowerCase() ||
      source.workspace.people.some(
        (person) => person.username?.toLowerCase() === username.toLowerCase()
      )
    )
  }

  const client = createCrucibleClient(configuration)
  const result = await client.GET("/users", {
    params: { query: { username: [username], limit: 1 } },
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!result.data)
    throw new CrucibleResponseError(result.response, result.error)
  return result.data.items.length > 0
}

export async function checkWorkspaceOwnUsername(
  username: string,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<{ available: boolean; message: string | null }> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const source = readWorkspaceFixture(scenario, readGlobalPrivilegeMode())
    if (source.status === "unavailable") throw new Error(source.reason)
    const taken = source.workspace.people.some(
      (person) =>
        person.unique_id !== source.workspace.account.unique_id &&
        person.username?.toLowerCase() === username.toLowerCase()
    )
    return {
      available: !taken,
      message: taken ? "This username is already taken." : null,
    }
  }

  const client = createCrucibleClient(configuration)
  const result = await client.GET("/account/username-availability", {
    params: { query: { username } },
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!result.data)
    throw new CrucibleResponseError(result.response, result.error)
  return {
    available: result.data.available,
    message: result.data.message ?? null,
  }
}

function toWorkspaceAccount(account: {
  authorization: WorkspaceAccount["authorization"]
  capabilities: WorkspaceAccount["capabilities"]
  email?: string | null
  first_name: string
  is_service_account?: boolean | null
  last_active_at?: string | null
  last_name: string
  orcid?: string | null
  orcid_verified?: boolean | null
  sign_in_methods?: string[] | null
  unique_id: string
  username?: string | null
}): WorkspaceAccount {
  return {
    authorization: account.authorization,
    capabilities: account.capabilities,
    email: account.email ?? null,
    first_name: account.first_name,
    is_service_account: account.is_service_account ?? false,
    last_active_at: account.last_active_at ?? null,
    last_name: account.last_name,
    orcid: account.orcid ?? null,
    orcid_verified: account.orcid_verified ?? null,
    sign_in_methods: account.sign_in_methods ?? null,
    unique_id: account.unique_id,
    username: account.username ?? null,
  }
}
