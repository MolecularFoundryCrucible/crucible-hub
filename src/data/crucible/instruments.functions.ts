import { createServerFn } from "@tanstack/react-start"
import { setResponseHeader } from "@tanstack/react-start/server"
import { z } from "zod"

import { safeCrucibleCall } from "@/server/crucible/safe-call.server"
import {
  instrumentAffiliationSchema,
  collectionCursorSchema,
  sortDirectionSchema,
} from "./collection-query"

import {
  addWorkspaceInstrumentMember as addWorkspaceInstrumentMemberServer,
  addWorkspaceInstrumentOperator as addWorkspaceInstrumentOperatorServer,
  checkWorkspaceInstrumentIdExactMatch,
  createWorkspaceInstrumentResource,
  patchWorkspaceInstrument,
  readWorkspaceInstrumentFacets,
  readWorkspaceInstrumentMembers,
  readWorkspaceInstrumentOperators,
  readWorkspaceInstruments,
  removeWorkspaceInstrumentMember as removeWorkspaceInstrumentMemberServer,
  removeWorkspaceInstrumentOperator as removeWorkspaceInstrumentOperatorServer,
  setWorkspaceInstrumentStatus,
  updateWorkspaceInstrumentMemberRole as updateWorkspaceInstrumentMemberRoleServer,
} from "./instruments.server"
import { dateOnlySchema } from "./collection-filters"
import {
  facetQuerySchema,
  facetSortSchema,
  instrumentFacetFieldSchema,
} from "./facets"
import { instrumentStatuses } from "./instrument-status"
import { queryCancellationMiddleware } from "./query-cancellation"
import { fixtureScenarioSchema } from "./fixture-scenarios"
import { instrumentIdSchema } from "./slugs"

const instrumentSortSchema = z.enum([
  "instrument_id",
  "name",
  "created",
  "updated",
  "activity",
  "location",
  "owner",
  "status",
])

const INSTRUMENT_MFID_MAX_LENGTH = 255
export const INSTRUMENT_ID_MAX_LENGTH = 25
export const INSTRUMENT_NAME_MAX_LENGTH = 255
export const INSTRUMENT_TYPE_MAX_LENGTH = 255
export const INSTRUMENT_DESCRIPTION_MAX_LENGTH = 10_000
export const INSTRUMENT_LOCATION_MAX_LENGTH = 255
export const INSTRUMENT_MANUFACTURER_MAX_LENGTH = 255
export const INSTRUMENT_MODEL_MAX_LENGTH = 255
export const INSTRUMENT_OTHER_ID_MAX_LENGTH = 255
export const INSTRUMENT_OTHER_ID_SOURCE_MAX_LENGTH = 255

export const instrumentListInputSchema = z.object({
  affiliation: instrumentAffiliationSchema.optional(),
  createdFrom: dateOnlySchema.optional(),
  createdTo: dateOnlySchema.optional(),
  cursor: collectionCursorSchema,
  direction: sortDirectionSchema.optional(),
  includeOwner: z.boolean().optional(),
  includeTotal: z.boolean().optional(),
  instrumentType: z
    .string()
    .trim()
    .min(1)
    .max(INSTRUMENT_TYPE_MAX_LENGTH)
    .optional(),
  limit: z.number().int().min(1).max(1000),
  location: z
    .string()
    .trim()
    .min(1)
    .max(INSTRUMENT_LOCATION_MAX_LENGTH)
    .optional(),
  manufacturer: z
    .string()
    .trim()
    .min(1)
    .max(INSTRUMENT_MANUFACTURER_MAX_LENGTH)
    .optional(),
  instrumentTypeIsNull: z.literal(true).optional(),
  manufacturerIsNull: z.literal(true).optional(),
  ownerId: z.string().trim().min(1).max(255).optional(),
  scenario: fixtureScenarioSchema.optional(),
  sort: instrumentSortSchema.optional(),
  status: z.enum(instrumentStatuses).optional(),
})

const instrumentFacetInputSchema = instrumentListInputSchema
  .omit({ includeOwner: true, includeTotal: true, sort: true })
  .extend({
    facetQuery: facetQuerySchema,
    field: instrumentFacetFieldSchema,
    sort: facetSortSchema.optional(),
  })

const canonicalInstrumentMfidSchema = z
  .string()
  .trim()
  .min(1)
  .max(INSTRUMENT_MFID_MAX_LENGTH)
  .regex(/^[a-zA-Z0-9_-]+$/)

const instrumentNameChangeSchema = z
  .string()
  .trim()
  .min(1)
  .max(INSTRUMENT_NAME_MAX_LENGTH)

const instrumentLocationChangeSchema = z
  .string()
  .trim()
  .min(1)
  .max(INSTRUMENT_LOCATION_MAX_LENGTH)

const nullableInstrumentTextChangeSchema = (maxLength: number) =>
  z.string().trim().min(1).max(maxLength).nullable().optional()

const instrumentRegistrationIdSchema = instrumentIdSchema

function hasDefinedChange(changes: Record<string, unknown>) {
  return Object.values(changes).some((value) => value !== undefined)
}

export const instrumentDescriptiveUpdateInputSchema = z
  .object({
    changes: z
      .object({
        description: nullableInstrumentTextChangeSchema(
          INSTRUMENT_DESCRIPTION_MAX_LENGTH
        ),
        instrument_id: instrumentRegistrationIdSchema.optional(),
        instrument_name: instrumentNameChangeSchema.optional(),
        instrument_type: nullableInstrumentTextChangeSchema(
          INSTRUMENT_TYPE_MAX_LENGTH
        ),
        location: instrumentLocationChangeSchema.optional(),
        manufacturer: nullableInstrumentTextChangeSchema(
          INSTRUMENT_MANUFACTURER_MAX_LENGTH
        ),
        model: nullableInstrumentTextChangeSchema(INSTRUMENT_MODEL_MAX_LENGTH),
        other_id: nullableInstrumentTextChangeSchema(
          INSTRUMENT_OTHER_ID_MAX_LENGTH
        ),
        other_id_source: nullableInstrumentTextChangeSchema(
          INSTRUMENT_OTHER_ID_SOURCE_MAX_LENGTH
        ),
      })
      .strict()
      .refine(hasDefinedChange, "At least one instrument change is required."),
    instrumentMfid: canonicalInstrumentMfidSchema,
    scenario: fixtureScenarioSchema.optional(),
  })
  .strict()

const instrumentLifecycleUpdateInputSchema = z
  .object({
    instrumentMfid: canonicalInstrumentMfidSchema,
    scenario: fixtureScenarioSchema.optional(),
    status: z.enum(instrumentStatuses),
  })
  .strict()

const instrumentOperatorInputSchema = z
  .object({
    instrumentMfid: canonicalInstrumentMfidSchema,
    scenario: fixtureScenarioSchema.optional(),
    serviceAccountId: canonicalInstrumentMfidSchema,
  })
  .strict()

const instrumentOperatorsInputSchema = z
  .object({
    instrumentMfid: canonicalInstrumentMfidSchema,
    scenario: fixtureScenarioSchema.optional(),
  })
  .strict()

const instrumentMemberInputFields = {
  instrumentMfid: canonicalInstrumentMfidSchema,
  scenario: fixtureScenarioSchema.optional(),
  userId: canonicalInstrumentMfidSchema,
}

const instrumentMemberRoleInputSchema = z
  .object({
    ...instrumentMemberInputFields,
    role: z.enum(["viewer", "editor", "admin"]),
  })
  .strict()

const removeInstrumentMemberInputSchema = z
  .object(instrumentMemberInputFields)
  .strict()

const instrumentCreateInputSchema = z
  .object({
    instrument: z
      .object({
        description: nullableInstrumentTextChangeSchema(
          INSTRUMENT_DESCRIPTION_MAX_LENGTH
        ),
        instrument_id: instrumentRegistrationIdSchema,
        instrument_name: instrumentNameChangeSchema,
        instrument_type: nullableInstrumentTextChangeSchema(
          INSTRUMENT_TYPE_MAX_LENGTH
        ),
        location: instrumentLocationChangeSchema,
        manufacturer: nullableInstrumentTextChangeSchema(
          INSTRUMENT_MANUFACTURER_MAX_LENGTH
        ),
        model: nullableInstrumentTextChangeSchema(INSTRUMENT_MODEL_MAX_LENGTH),
        other_id: nullableInstrumentTextChangeSchema(
          INSTRUMENT_OTHER_ID_MAX_LENGTH
        ),
        other_id_source: nullableInstrumentTextChangeSchema(
          INSTRUMENT_OTHER_ID_SOURCE_MAX_LENGTH
        ),
      })
      .strict(),
    scenario: fixtureScenarioSchema.optional(),
  })
  .strict()

export const getWorkspaceInstruments = createServerFn({ method: "GET" })
  .middleware([queryCancellationMiddleware])
  .validator(instrumentListInputSchema)
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      readWorkspaceInstruments(data, context.requestSignal)
    )
  })

export const getWorkspaceInstrumentFacets = createServerFn({ method: "GET" })
  .middleware([queryCancellationMiddleware])
  .validator(instrumentFacetInputSchema)
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      readWorkspaceInstrumentFacets(data, context.requestSignal)
    )
  })

export const getWorkspaceInstrumentMembers = createServerFn({ method: "GET" })
  .middleware([queryCancellationMiddleware])
  .validator(instrumentOperatorsInputSchema)
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      readWorkspaceInstrumentMembers(
        data.instrumentMfid,
        data.scenario,
        context.requestSignal
      )
    )
  })

export const addWorkspaceInstrumentMember = createServerFn({ method: "POST" })
  .middleware([queryCancellationMiddleware])
  .validator(instrumentMemberRoleInputSchema)
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      addWorkspaceInstrumentMemberServer(
        data.instrumentMfid,
        data.userId,
        data.role,
        data.scenario,
        context.requestSignal
      )
    )
  })

export const updateWorkspaceInstrumentMemberRole = createServerFn({
  method: "POST",
})
  .middleware([queryCancellationMiddleware])
  .validator(instrumentMemberRoleInputSchema)
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      updateWorkspaceInstrumentMemberRoleServer(
        data.instrumentMfid,
        data.userId,
        data.role,
        data.scenario,
        context.requestSignal
      )
    )
  })

export const removeWorkspaceInstrumentMember = createServerFn({
  method: "POST",
})
  .middleware([queryCancellationMiddleware])
  .validator(removeInstrumentMemberInputSchema)
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      removeWorkspaceInstrumentMemberServer(
        data.instrumentMfid,
        data.userId,
        data.scenario,
        context.requestSignal
      )
    )
  })

export const getWorkspaceInstrumentOperators = createServerFn({ method: "GET" })
  .middleware([queryCancellationMiddleware])
  .validator(instrumentOperatorsInputSchema)
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      readWorkspaceInstrumentOperators(
        data.instrumentMfid,
        data.scenario,
        context.requestSignal
      )
    )
  })

export const addWorkspaceInstrumentOperator = createServerFn({ method: "POST" })
  .middleware([queryCancellationMiddleware])
  .validator(instrumentOperatorInputSchema)
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      addWorkspaceInstrumentOperatorServer(
        data.instrumentMfid,
        data.serviceAccountId,
        data.scenario,
        context.requestSignal
      )
    )
  })

export const removeWorkspaceInstrumentOperator = createServerFn({
  method: "POST",
})
  .middleware([queryCancellationMiddleware])
  .validator(instrumentOperatorInputSchema)
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      removeWorkspaceInstrumentOperatorServer(
        data.instrumentMfid,
        data.serviceAccountId,
        data.scenario,
        context.requestSignal
      )
    )
  })

export const createWorkspaceInstrument = createServerFn({ method: "POST" })
  .middleware([queryCancellationMiddleware])
  .validator(instrumentCreateInputSchema)
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      createWorkspaceInstrumentResource(
        data.instrument,
        data.scenario,
        context.requestSignal
      )
    )
  })

export const updateWorkspaceInstrument = createServerFn({ method: "POST" })
  .middleware([queryCancellationMiddleware])
  .validator(instrumentDescriptiveUpdateInputSchema)
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      patchWorkspaceInstrument(
        data.instrumentMfid,
        data.changes,
        data.scenario,
        context.requestSignal
      )
    )
  })

export const updateWorkspaceInstrumentStatus = createServerFn({
  method: "POST",
})
  .middleware([queryCancellationMiddleware])
  .validator(instrumentLifecycleUpdateInputSchema)
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      setWorkspaceInstrumentStatus(
        data.instrumentMfid,
        data.status,
        data.scenario,
        context.requestSignal
      )
    )
  })

export const checkWorkspaceInstrumentId = createServerFn({ method: "GET" })
  .middleware([queryCancellationMiddleware])
  .validator(
    z.object({
      instrumentId: instrumentIdSchema,
      scenario: fixtureScenarioSchema.optional(),
    })
  )
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      checkWorkspaceInstrumentIdExactMatch(
        data.instrumentId,
        data.scenario,
        context.requestSignal
      )
    )
  })
