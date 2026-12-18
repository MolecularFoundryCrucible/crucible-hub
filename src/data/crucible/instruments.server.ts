import { compareNullsLast, personSortKey } from "./fixture-sort"
import "@tanstack/react-start/server-only"

import type { components } from "@/generated/crucible-api"
import { CrucibleResponseError } from "@/server/crucible/request-error.server"

import { createCrucibleClient } from "../../server/crucible/client.server"
import { crucibleRequestSignal } from "../../server/crucible/request-signal.server"
import { demoWorkspace } from "./fixtures/demo-workspace"
import { readWorkspaceConfiguration } from "./workspace-config.server"
import {
  assertFixtureScenarioAvailable,
  readWorkspaceFixture,
} from "./workspace-fixture.server"
import {
  instrumentStatuses,
  isWorkspaceInstrumentStatus,
} from "./instrument-status"
import type { InstrumentAffiliation } from "./collection-query"
import { createdWithin, creationTimeBounds } from "./creation-time.server"
import { fixtureCursorPage } from "./pagination"
import type {
  FacetSort,
  InstrumentFacetField,
  WorkspaceFacetPage,
} from "./facets"
import {
  facetBuckets,
  fixtureFacetPage,
  resolvedFacetBuckets,
  toWorkspaceFacetPage,
} from "./facets.server"
import { fixtureEntryCapabilities } from "./entry-capabilities"
import { toWorkspaceResourceDetail } from "./resources.server"
import type { FixtureScenario } from "./fixture-scenarios"
import type {
  WorkspaceInstrumentDescriptiveUpdate,
  WorkspaceInstrument,
  WorkspaceInstrumentLifecycleUpdate,
  WorkspaceInstrumentCreate,
  WorkspaceInstrumentMember,
  WorkspaceInstrumentMembershipRole,
  WorkspaceInstrumentOperator,
  WorkspaceInstrumentPage,
  WorkspaceInstrumentSort,
  WorkspaceInstrumentStatus,
  WorkspacePerson,
  WorkspaceResourceDetail,
  WorkspaceSortDirection,
} from "./workspace-source"

type Schema<TSchemaName extends keyof components["schemas"]> =
  components["schemas"][TSchemaName]

function safeOwner(value: unknown): WorkspacePerson | null {
  if (typeof value !== "object" || value === null) return null
  const owner = value as Record<string, unknown>
  if (
    typeof owner.unique_id !== "string" ||
    typeof owner.first_name !== "string" ||
    typeof owner.last_name !== "string" ||
    (typeof owner.is_service_account !== "boolean" &&
      owner.is_service_account != null) ||
    (typeof owner.username !== "string" && owner.username != null)
  ) {
    return null
  }
  return {
    unique_id: owner.unique_id,
    first_name: owner.first_name,
    is_service_account: owner.is_service_account === true,
    last_name: owner.last_name,
    username: owner.username ?? null,
  }
}

function toWorkspaceInstrument(
  instrument: Schema<"InstrumentResponse">
): WorkspaceInstrument {
  return {
    creation_time: instrument.creation_time,
    instrument_id: instrument.instrument_id,
    unique_id: instrument.unique_id,
    instrument_name: instrument.instrument_name,
    instrument_type: instrument.instrument_type,
    status: instrument.status,
    description: instrument.description,
    location: instrument.location,
    manufacturer: instrument.manufacturer,
    model: instrument.model,
    modification_time: instrument.modification_time,
    last_activity_at: instrument.last_activity_at,
    other_id: instrument.other_id,
    other_id_source: instrument.other_id_source,
    capabilities: instrument.capabilities ?? null,
    owner: safeOwner(instrument.owner),
    role: instrument.role ?? null,
  }
}

function fixtureWorkspace(scenario?: FixtureScenario) {
  const source = readWorkspaceFixture(scenario)
  if (source.status === "unavailable") throw new Error(source.reason)
  return source.workspace
}

function fixtureInstrumentOperators(
  instrumentMfid: string,
  scenario?: FixtureScenario
): WorkspaceInstrumentOperator[] {
  const workspace = fixtureWorkspace(scenario)
  if (
    !workspace.instruments.some(
      (instrument) => instrument.unique_id === instrumentMfid
    )
  ) {
    throw new CrucibleResponseError(404)
  }
  const operators = workspace.projects
    .flatMap((project) =>
      "members" in project && project.members ? project.members : []
    )
    .filter((member) => member.is_service_account === true)
  return [
    ...new Map(operators.map((member) => [member.unique_id, member])).values(),
  ]
}

const fixtureInstrumentMemberStates = new Map<
  string,
  WorkspaceInstrumentMember[]
>()

function fixtureInstrumentMemberState(
  instrumentMfid: string,
  scenario: FixtureScenario | undefined
) {
  const key = `${scenario ?? "default"}:${instrumentMfid}`
  const existing = fixtureInstrumentMemberStates.get(key)
  if (existing) return existing
  const workspace = fixtureWorkspace(scenario)
  const instrument = workspace.instruments.find(
    (candidate) => candidate.unique_id === instrumentMfid
  )
  if (!instrument) throw new CrucibleResponseError(404)
  const owner = safeOwner(instrument.owner)
  const collaborator = workspace.people.find(
    (person) => person.unique_id === "0000-0000-0000-0018"
  )
  const members: WorkspaceInstrumentMember[] = [
    ...(owner ? [{ ...owner, role: "owner" }] : []),
    ...(collaborator &&
    instrumentMfid === demoWorkspace.instruments[0].unique_id
      ? [{ ...collaborator, role: "editor" }]
      : []),
  ]
  fixtureInstrumentMemberStates.set(key, members)
  return members
}

function fixtureInstrumentMembers(
  instrumentMfid: string,
  scenario: FixtureScenario | undefined,
  members: readonly WorkspaceInstrumentMember[]
): WorkspaceInstrumentMember[] {
  const workspace = fixtureWorkspace(scenario)
  const instrument = workspace.instruments.find(
    (candidate) => candidate.unique_id === instrumentMfid
  )
  const maxGrantRole = instrument?.capabilities?.max_grant_role
  fixtureInstrumentMemberStates.set(
    `${scenario ?? "default"}:${instrumentMfid}`,
    [...members]
  )
  return members.map((member) => ({
    ...member,
    capabilities: fixtureEntryCapabilities({
      maxGrantRole,
      role: member.role,
      self: member.unique_id === workspace.account.unique_id,
    }),
  }))
}

/** People with a role on the instrument, or null when hidden. */
export async function readWorkspaceInstrumentMembers(
  instrumentMfid: string,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceInstrumentMember[] | null> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    if (requestSignal?.aborted) throw requestSignal.reason
    return fixtureInstrumentMembers(
      instrumentMfid,
      scenario,
      fixtureInstrumentMemberState(instrumentMfid, scenario)
    )
  }

  const client = createCrucibleClient(configuration)
  const result = await client.GET("/instruments/{instrument_ref}", {
    params: {
      path: { instrument_ref: instrumentMfid },
      query: {
        include_members: true,
        include_metadata: false,
        include_owner: false,
      },
    },
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!result.data)
    throw new CrucibleResponseError(result.response, result.error)
  return result.data.members ?? null
}

export async function addWorkspaceInstrumentMember(
  instrumentMfid: string,
  userId: string,
  role: WorkspaceInstrumentMembershipRole,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceInstrumentMember[]> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const members = fixtureInstrumentMemberState(instrumentMfid, scenario)
    const existing = members.find((member) => member.unique_id === userId)
    if (existing) {
      if (existing.role !== role) throw new CrucibleResponseError(409)
      return fixtureInstrumentMembers(instrumentMfid, scenario, members)
    }
    const person = fixtureWorkspace(scenario).people.find(
      (candidate) => candidate.unique_id === userId
    )
    if (!person) throw new CrucibleResponseError(404)
    if (person.is_service_account) throw new CrucibleResponseError(422)
    return fixtureInstrumentMembers(instrumentMfid, scenario, [
      ...members,
      {
        first_name: person.first_name,
        is_service_account: false,
        last_name: person.last_name,
        role,
        unique_id: person.unique_id,
        username: person.username,
      },
    ])
  }

  const client = createCrucibleClient(configuration)
  const result = await client.POST(
    "/instruments/{instrument_ref}/users/{user_ref}",
    {
      params: {
        path: { instrument_ref: instrumentMfid, user_ref: userId },
        query: { role },
      },
      signal: crucibleRequestSignal(requestSignal),
    }
  )
  if (!result.data)
    throw new CrucibleResponseError(result.response, result.error)
  return result.data
}

export async function updateWorkspaceInstrumentMemberRole(
  instrumentMfid: string,
  userId: string,
  role: WorkspaceInstrumentMembershipRole,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceInstrumentMember[]> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const members = fixtureInstrumentMemberState(instrumentMfid, scenario)
    const member = members.find((candidate) => candidate.unique_id === userId)
    if (!member) throw new CrucibleResponseError(404)
    if (member.role === "owner") throw new CrucibleResponseError(409)
    return fixtureInstrumentMembers(
      instrumentMfid,
      scenario,
      members.map((candidate) =>
        candidate === member ? { ...candidate, role } : candidate
      )
    )
  }

  const client = createCrucibleClient(configuration)
  const result = await client.PATCH(
    "/instruments/{instrument_ref}/users/{user_ref}",
    {
      params: {
        path: { instrument_ref: instrumentMfid, user_ref: userId },
        query: { role },
      },
      signal: crucibleRequestSignal(requestSignal),
    }
  )
  if (!result.data)
    throw new CrucibleResponseError(result.response, result.error)
  return result.data
}

export async function removeWorkspaceInstrumentMember(
  instrumentMfid: string,
  userId: string,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceInstrumentMember[]> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const members = fixtureInstrumentMemberState(instrumentMfid, scenario)
    const member = members.find((candidate) => candidate.unique_id === userId)
    if (!member) throw new CrucibleResponseError(404)
    if (member.role === "owner") throw new CrucibleResponseError(409)
    return fixtureInstrumentMembers(
      instrumentMfid,
      scenario,
      members.filter((candidate) => candidate !== member)
    )
  }

  const client = createCrucibleClient(configuration)
  const result = await client.DELETE(
    "/instruments/{instrument_ref}/users/{user_ref}",
    {
      params: { path: { instrument_ref: instrumentMfid, user_ref: userId } },
      signal: crucibleRequestSignal(requestSignal),
    }
  )
  if (!result.data)
    throw new CrucibleResponseError(result.response, result.error)
  return result.data
}

export async function readWorkspaceInstrumentOperators(
  instrumentMfid: string,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceInstrumentOperator[]> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    return fixtureInstrumentOperators(instrumentMfid, scenario)
  }

  const client = createCrucibleClient(configuration)
  const result = await client.GET(
    "/instruments/{instrument_ref}/service_accounts",
    {
      params: { path: { instrument_ref: instrumentMfid } },
      signal: crucibleRequestSignal(requestSignal),
    }
  )
  if (!result.data)
    throw new CrucibleResponseError(result.response, result.error)
  return result.data
}

export async function addWorkspaceInstrumentOperator(
  instrumentMfid: string,
  serviceAccountId: string,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceInstrumentOperator[]> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const operators = fixtureInstrumentOperators(instrumentMfid, scenario)
    if (operators.some((operator) => operator.unique_id === serviceAccountId)) {
      return operators
    }
    const workspace = fixtureWorkspace(scenario)
    const member = workspace.projects
      .flatMap((project) =>
        "members" in project && project.members ? project.members : []
      )
      .find(
        (candidate) =>
          candidate.is_service_account === true &&
          candidate.unique_id === serviceAccountId
      )
    if (!member) throw new CrucibleResponseError(404)
    return [...operators, { ...member, role: "admin" }]
  }

  const client = createCrucibleClient(configuration)
  const result = await client.POST(
    "/instruments/{instrument_ref}/service_accounts/{service_account_ref}",
    {
      params: {
        path: {
          instrument_ref: instrumentMfid,
          service_account_ref: serviceAccountId,
        },
      },
      signal: crucibleRequestSignal(requestSignal),
    }
  )
  if (!result.data)
    throw new CrucibleResponseError(result.response, result.error)
  return result.data
}

export async function removeWorkspaceInstrumentOperator(
  instrumentMfid: string,
  serviceAccountId: string,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceInstrumentOperator[]> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    return fixtureInstrumentOperators(instrumentMfid, scenario).filter(
      (operator) => operator.unique_id !== serviceAccountId
    )
  }

  const client = createCrucibleClient(configuration)
  const result = await client.DELETE(
    "/instruments/{instrument_ref}/service_accounts/{service_account_ref}",
    {
      params: {
        path: {
          instrument_ref: instrumentMfid,
          service_account_ref: serviceAccountId,
        },
      },
      signal: crucibleRequestSignal(requestSignal),
    }
  )
  if (!result.data)
    throw new CrucibleResponseError(result.response, result.error)
  return result.data
}

export async function createWorkspaceInstrumentResource(
  instrument: WorkspaceInstrumentCreate,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceResourceDetail> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const workspace = fixtureWorkspace(scenario)
    if (
      workspace.instruments.some(
        (candidate) =>
          candidate.instrument_id?.toLocaleLowerCase() ===
          instrument.instrument_id.toLocaleLowerCase()
      )
    ) {
      throw new CrucibleResponseError(409)
    }
    const template = demoWorkspace.instruments[0]
    return toWorkspaceResourceDetail({
      ...template,
      ...instrument,
      unique_id: `fixture-instrument-${instrument.instrument_id}`,
      creation_time: new Date().toISOString(),
      modification_time: null,
      owner: workspace.account,
      owner_orcid: workspace.account.unique_id,
      resource_type: "instrument",
      scientific_metadata: null,
      status: "active",
    })
  }

  const client = createCrucibleClient(configuration)
  const result = await client.POST("/instruments", {
    body: instrument,
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!result.data)
    throw new CrucibleResponseError(result.response, result.error)
  return toWorkspaceResourceDetail(result.data)
}

type InstrumentDescriptiveChanges = {
  description?: string | null
  instrument_id?: string
  instrument_name?: string
  instrument_type?: string | null
  location?: string
  manufacturer?: string | null
  model?: string | null
  other_id?: string | null
  other_id_source?: string | null
}

function workspaceInstrumentDescriptiveUpdate(
  instrument: WorkspaceInstrumentDescriptiveUpdate
): WorkspaceInstrumentDescriptiveUpdate {
  return {
    description: instrument.description ?? null,
    instrument_id: instrument.instrument_id ?? null,
    instrument_name: instrument.instrument_name,
    instrument_type: instrument.instrument_type ?? null,
    location: instrument.location,
    manufacturer: instrument.manufacturer ?? null,
    model: instrument.model ?? null,
    modification_time: instrument.modification_time ?? null,
    other_id: instrument.other_id ?? null,
    other_id_source: instrument.other_id_source ?? null,
    unique_id: instrument.unique_id,
  }
}

export async function patchWorkspaceInstrument(
  instrumentMfid: string,
  changes: InstrumentDescriptiveChanges,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceInstrumentDescriptiveUpdate> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const workspace = fixtureWorkspace(scenario)
    const instrument = workspace.instruments.find(
      (candidate) => candidate.unique_id === instrumentMfid
    )
    if (!instrument) throw new CrucibleResponseError(404)
    if (
      changes.instrument_id &&
      workspace.instruments.some(
        (candidate) =>
          candidate.unique_id !== instrumentMfid &&
          candidate.instrument_id?.toLocaleLowerCase() ===
            changes.instrument_id?.toLocaleLowerCase()
      )
    ) {
      throw new CrucibleResponseError(409)
    }
    return workspaceInstrumentDescriptiveUpdate({
      description: instrument.description ?? null,
      instrument_id: instrument.instrument_id ?? null,
      instrument_name: instrument.instrument_name,
      instrument_type: instrument.instrument_type ?? null,
      location: instrument.location,
      manufacturer: instrument.manufacturer ?? null,
      model: instrument.model ?? null,
      modification_time: instrument.modification_time ?? null,
      other_id: instrument.other_id ?? null,
      other_id_source: instrument.other_id_source ?? null,
      unique_id: instrument.unique_id,
      ...changes,
    })
  }

  const client = createCrucibleClient(configuration)
  const result = await client.PATCH("/instruments/{instrument_ref}", {
    body: changes,
    params: { path: { instrument_ref: instrumentMfid } },
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!result.data) {
    throw new CrucibleResponseError(result.response, result.error)
  }
  return workspaceInstrumentDescriptiveUpdate({
    description: result.data.description ?? null,
    instrument_id: result.data.instrument_id ?? null,
    instrument_name: result.data.instrument_name,
    instrument_type: result.data.instrument_type ?? null,
    location: result.data.location,
    manufacturer: result.data.manufacturer ?? null,
    model: result.data.model ?? null,
    modification_time: result.data.modification_time ?? null,
    other_id: result.data.other_id ?? null,
    other_id_source: result.data.other_id_source ?? null,
    unique_id: result.data.unique_id,
  })
}

function workspaceInstrumentLifecycleUpdate(
  instrument: Schema<"InstrumentResponse">
): WorkspaceInstrumentLifecycleUpdate {
  if (!isWorkspaceInstrumentStatus(instrument.status)) {
    throw new Error("The instrument status response is invalid.")
  }
  return {
    modification_time: instrument.modification_time ?? null,
    status: instrument.status,
    unique_id: instrument.unique_id,
  }
}

export async function setWorkspaceInstrumentStatus(
  instrumentMfid: string,
  status: WorkspaceInstrumentStatus,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceInstrumentLifecycleUpdate> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    const instrument = fixtureWorkspace(scenario).instruments.find(
      (candidate) => candidate.unique_id === instrumentMfid
    )
    if (!instrument) throw new CrucibleResponseError(404)
    return {
      modification_time: instrument.modification_time ?? null,
      status,
      unique_id: instrument.unique_id,
    }
  }

  const client = createCrucibleClient(configuration)
  const result = await client.POST("/instruments/{instrument_ref}/status", {
    params: {
      path: { instrument_ref: instrumentMfid },
      query: { status },
    },
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!result.data) {
    throw new CrucibleResponseError(result.response, result.error)
  }
  const update = workspaceInstrumentLifecycleUpdate(result.data)
  if (update.unique_id !== instrumentMfid) {
    throw new Error("The instrument status response is invalid.")
  }
  return update
}

type InstrumentFilters = {
  affiliation?: InstrumentAffiliation
  createdFrom?: string
  createdTo?: string
  instrumentType?: string
  location?: string
  manufacturer?: string
  instrumentTypeIsNull?: true
  manufacturerIsNull?: true
  ownerId?: string
  status?: WorkspaceInstrumentStatus
}

function sameText(left: string | null | undefined, right: string) {
  return (left ?? "").toLowerCase() === right.toLowerCase()
}

function fixtureInstrumentRows(
  workspace: {
    account: { unique_id: string }
    instruments: readonly WorkspaceInstrument[]
  },
  filters: InstrumentFilters
) {
  return workspace.instruments.filter(
    (instrument) =>
      (!filters.status || instrument.status === filters.status) &&
      (!filters.affiliation ||
        instrument.owner?.unique_id === workspace.account.unique_id ||
        (filters.affiliation === "managed" &&
          instrument.capabilities?.can_manage_access === true)) &&
      (!filters.ownerId || instrument.owner?.unique_id === filters.ownerId) &&
      (!filters.instrumentType ||
        sameText(instrument.instrument_type, filters.instrumentType)) &&
      (!filters.location || sameText(instrument.location, filters.location)) &&
      (!filters.manufacturer ||
        sameText(instrument.manufacturer, filters.manufacturer)) &&
      createdWithin(instrument.creation_time, creationTimeBounds(filters)) &&
      (!filters.instrumentTypeIsNull || !instrument.instrument_type) &&
      (!filters.manufacturerIsNull || !instrument.manufacturer)
  )
}

function instrumentAffiliationQuery(
  affiliation: InstrumentAffiliation | undefined
): Schema<"InstrumentAffiliation">[] | undefined {
  if (affiliation === "managed") return ["owner", "maintainer"]
  return affiliation ? ["owner"] : undefined
}

function instrumentFilterQuery(filters: InstrumentFilters) {
  return {
    affiliation: instrumentAffiliationQuery(filters.affiliation),
    ...creationTimeBounds(filters),
    instrument_type: filters.instrumentType
      ? [filters.instrumentType]
      : undefined,
    location: filters.location ? [filters.location] : undefined,
    instrument_type_is_null: filters.instrumentTypeIsNull,
    manufacturer: filters.manufacturer ? [filters.manufacturer] : undefined,
    manufacturer_is_null: filters.manufacturerIsNull,
    owner_ref: filters.ownerId ? [filters.ownerId] : undefined,
    status: filters.status ? [filters.status] : undefined,
  }
}

function withoutInstrumentFacetField(
  field: InstrumentFacetField,
  filters: InstrumentFilters
): InstrumentFilters {
  switch (field) {
    case "instrument_type":
      return {
        ...filters,
        instrumentType: undefined,
        instrumentTypeIsNull: undefined,
      }
    case "location":
      return { ...filters, location: undefined }
    case "manufacturer":
      return {
        ...filters,
        manufacturer: undefined,
        manufacturerIsNull: undefined,
      }
    case "owner":
      return { ...filters, ownerId: undefined }
  }
  return field satisfies never
}

export async function readWorkspaceInstrumentFacets(
  input: InstrumentFilters & {
    cursor?: string
    direction?: WorkspaceSortDirection
    facetQuery?: string
    field: InstrumentFacetField
    limit: number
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
    assertFixtureScenarioAvailable(input.scenario, "instruments")
    const source = readWorkspaceFixture(input.scenario)
    if (source.status === "unavailable") throw new Error(source.reason)
    const instruments = fixtureInstrumentRows(
      source.workspace,
      withoutInstrumentFacetField(input.field, input)
    )
    const { field } = input
    const buckets =
      field === "owner"
        ? resolvedFacetBuckets(
            instruments,
            (instrument) => instrument.owner?.unique_id,
            (instrument) => instrument.owner,
            "owner"
          )
        : facetBuckets(instruments.map((instrument) => instrument[field]))
    return fixtureFacetPage(buckets, input, field)
  }

  const result = await createCrucibleClient(configuration).GET(
    "/instruments/facets",
    {
      params: {
        query: {
          ...instrumentFilterQuery(
            withoutInstrumentFacetField(input.field, input)
          ),
          cursor: input.cursor,
          direction: input.direction,
          facet_query: input.facetQuery,
          field: input.field,
          limit: input.limit,
          sort: input.sort,
        },
      },
      signal: crucibleRequestSignal(requestSignal),
    }
  )
  if (!result.data) {
    throw new CrucibleResponseError(result.response, result.error)
  }
  return toWorkspaceFacetPage(result.data, input.field)
}

export async function readWorkspaceInstruments(
  {
    affiliation,
    createdFrom,
    createdTo,
    cursor,
    direction,
    includeOwner,
    includeTotal,
    instrumentType,
    limit,
    location,
    manufacturer,
    instrumentTypeIsNull,
    manufacturerIsNull,
    ownerId,
    scenario,
    sort,
    status,
  }: {
    affiliation?: InstrumentAffiliation
    createdFrom?: string
    createdTo?: string
    cursor?: string
    direction?: WorkspaceSortDirection
    includeOwner?: boolean
    includeTotal?: boolean
    instrumentType?: string
    limit: number
    location?: string
    manufacturer?: string
    instrumentTypeIsNull?: true
    manufacturerIsNull?: true
    ownerId?: string
    scenario?: FixtureScenario
    sort?: WorkspaceInstrumentSort
    status?: WorkspaceInstrumentStatus
  },
  requestSignal?: AbortSignal
): Promise<WorkspaceInstrumentPage> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    assertFixtureScenarioAvailable(scenario, "instruments")
    const source = readWorkspaceFixture(scenario)
    if (source.status === "unavailable") throw new Error(source.reason)
    let instruments = fixtureInstrumentRows(source.workspace, {
      affiliation,
      createdFrom,
      createdTo,
      instrumentType,
      location,
      manufacturer,
      instrumentTypeIsNull,
      manufacturerIsNull,
      ownerId,
      status,
    })
    if (sort) {
      const dir = direction === "desc" ? -1 : 1
      instruments = [...instruments].sort((a, b) => {
        if (sort === "name")
          return (
            dir *
            (a.instrument_name || "").localeCompare(b.instrument_name || "")
          )
        if (sort === "instrument_id")
          return (
            dir * (a.instrument_id || "").localeCompare(b.instrument_id || "")
          )
        if (sort === "location")
          return compareNullsLast(
            a.location.toLocaleLowerCase(),
            b.location.toLocaleLowerCase(),
            dir
          )
        if (sort === "owner")
          return compareNullsLast(
            personSortKey(a.owner),
            personSortKey(b.owner),
            dir
          )
        if (sort === "status")
          return compareNullsLast(
            a.status ? instrumentStatuses.indexOf(a.status) : null,
            b.status ? instrumentStatuses.indexOf(b.status) : null,
            dir
          )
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
    const page = fixtureCursorPage(instruments, { cursor, limit })
    return {
      ...page,
      items:
        includeOwner === false
          ? page.items.map((instrument) => ({ ...instrument, owner: null }))
          : page.items,
      total: includeTotal === false ? null : page.total,
    }
  }

  const client = createCrucibleClient(configuration)
  const result = await client.GET("/instruments", {
    params: {
      query: {
        ...instrumentFilterQuery({
          affiliation,
          createdFrom,
          createdTo,
          instrumentType,
          location,
          manufacturer,
          instrumentTypeIsNull,
          manufacturerIsNull,
          ownerId,
          status,
        }),
        cursor,
        direction: sort ? direction : undefined,
        include_owner: includeOwner ?? true,
        include_total: includeTotal ?? true,
        limit,
        sort: sort ?? undefined,
      },
    },
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!result.data) {
    throw new CrucibleResponseError(result.response, result.error)
  }
  return {
    items: result.data.items.map(toWorkspaceInstrument),
    limit: result.data.limit,
    nextCursor: result.data.next_cursor ?? null,
    total: result.data.total ?? null,
  }
}

export async function checkWorkspaceInstrumentIdExactMatch(
  instrumentId: string,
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
    return source.workspace.instruments.some(
      (instrument) =>
        instrument.instrument_id?.toLowerCase() === instrumentId.toLowerCase()
    )
  }

  const client = createCrucibleClient(configuration)
  const result = await client.GET("/instruments", {
    params: {
      query: {
        instrument_id: instrumentId,
        limit: 1,
      },
    },
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!result.data)
    throw new CrucibleResponseError(result.response, result.error)
  return result.data.items.length > 0
}
