import { createServerFn } from "@tanstack/react-start"
import { setResponseHeader } from "@tanstack/react-start/server"
import { z } from "zod"

import { safeCrucibleCall } from "@/server/crucible/safe-call.server"

import { fixtureScenarioSchema } from "./fixture-scenarios"
import {
  checkWorkspaceOwnUsername,
  checkWorkspaceUsernameExactMatch,
  patchWorkspaceAccount,
  readWorkspaceAccount,
  syncWorkspaceAccountProjects,
} from "./account.server"
import { queryCancellationMiddleware } from "./query-cancellation"
import { usernameSchema } from "./slugs"

const profileNameSchema = z.string().trim().min(1).max(255)
const profileEmailSchema = z.string().trim().email().max(320).nullable()
const profileUsernameSchema = usernameSchema.nullable()

export const accountProfileUpdateInputSchema = z
  .object({
    changes: z
      .object({
        email: profileEmailSchema.optional(),
        first_name: profileNameSchema.optional(),
        last_name: profileNameSchema.optional(),
        username: profileUsernameSchema.optional(),
      })
      .strict()
      .refine(
        (changes) => Object.keys(changes).length > 0,
        "At least one profile change is required."
      ),
    scenario: fixtureScenarioSchema.optional(),
  })
  .strict()

export const getWorkspaceAccount = createServerFn({ method: "GET" })
  .middleware([queryCancellationMiddleware])
  .validator(z.object({ scenario: fixtureScenarioSchema.optional() }))
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      readWorkspaceAccount(data.scenario, context.requestSignal)
    )
  })

export const updateWorkspaceAccount = createServerFn({ method: "POST" })
  .middleware([queryCancellationMiddleware])
  .validator(accountProfileUpdateInputSchema)
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      patchWorkspaceAccount(data.changes, data.scenario, context.requestSignal)
    )
  })

export const syncWorkspaceAccountProjectsFn = createServerFn({
  method: "POST",
})
  .middleware([queryCancellationMiddleware])
  .validator(z.object({ scenario: fixtureScenarioSchema.optional() }).strict())
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      syncWorkspaceAccountProjects(data.scenario, context.requestSignal)
    )
  })

export const checkWorkspaceUsername = createServerFn({ method: "GET" })
  .middleware([queryCancellationMiddleware])
  .validator(
    z.object({
      username: usernameSchema,
      scenario: fixtureScenarioSchema.optional(),
    })
  )
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      checkWorkspaceUsernameExactMatch(
        data.username,
        data.scenario,
        context.requestSignal
      )
    )
  })

export const checkWorkspaceOwnUsernameAvailability = createServerFn({
  method: "GET",
})
  .middleware([queryCancellationMiddleware])
  .validator(
    z.object({
      username: usernameSchema,
      scenario: fixtureScenarioSchema.optional(),
    })
  )
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      checkWorkspaceOwnUsername(
        data.username,
        data.scenario,
        context.requestSignal
      )
    )
  })
