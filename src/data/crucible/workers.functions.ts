import { createServerFn } from "@tanstack/react-start"
import { setResponseHeader } from "@tanstack/react-start/server"
import { z } from "zod"

import { safeCrucibleCall } from "@/server/crucible/safe-call.server"

import { fixtureScenarioSchema } from "./fixture-scenarios"
import { queryCancellationMiddleware } from "./query-cancellation"
import {
  readWorkspaceWorkerDeployment,
  readWorkspaceWorkers,
  removeWorkspaceWorkerDeployment,
} from "./workers.server"

const deploymentInputSchema = z
  .object({
    name: z.string().min(1).max(253),
    scenario: fixtureScenarioSchema.optional(),
  })
  .strict()

export const getWorkspaceWorkers = createServerFn({ method: "GET" })
  .middleware([queryCancellationMiddleware])
  .validator(
    z
      .object({
        kind: z.enum(["ingestion", "postprocessing"]),
        scenario: fixtureScenarioSchema.optional(),
      })
      .strict()
  )
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      readWorkspaceWorkers(data.kind, data.scenario, context.requestSignal)
    )
  })

export const getWorkspaceWorkerDeployment = createServerFn({ method: "GET" })
  .middleware([queryCancellationMiddleware])
  .validator(deploymentInputSchema)
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      readWorkspaceWorkerDeployment(
        data.name,
        data.scenario,
        context.requestSignal
      )
    )
  })

export const removeWorkspaceWorkerDeploymentFn = createServerFn({
  method: "POST",
})
  .middleware([queryCancellationMiddleware])
  .validator(deploymentInputSchema)
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store")
    return safeCrucibleCall(context.correlationId, () =>
      removeWorkspaceWorkerDeployment(
        data.name,
        data.scenario,
        context.requestSignal
      )
    )
  })
