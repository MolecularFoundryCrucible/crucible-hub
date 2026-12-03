import "@tanstack/react-start/server-only"

import { z } from "zod"

import { requireAdministratorView } from "@/server/crucible/privilege-mode.server"
import {
  CrucibleContractError,
  CrucibleResponseError,
} from "@/server/crucible/request-error.server"

import { createCrucibleClient } from "../../server/crucible/client.server"
import { crucibleRequestSignal } from "../../server/crucible/request-signal.server"
import type { FixtureScenario } from "./fixture-scenarios"
import { readWorkspaceConfiguration } from "./workspace-config.server"
import { readWorkspaceFixture } from "./workspace-fixture.server"
import type { WorkspaceWorkerKind, WorkspaceWorkers } from "./workspace-source"

const capabilitiesSchema = z.array(
  z
    .object({
      description: z.string().nullable().optional(),
      file_extensions: z.array(z.string()).optional(),
      name: z.string(),
    })
    .passthrough()
)

const declarationSchema = {
  buckets: z.array(z.string()),
  capabilities: capabilitiesSchema,
  kind: z.string(),
  last_seen_at: z.string(),
  package_version: z.string().nullable().optional(),
  scales_to_zero: z.boolean().optional(),
  store_ids: z.array(z.string()),
  worker_version: z.string().nullable().optional(),
}

const apiPodsSchema = z
  .array(
    z
      .object({
        ...declarationSchema,
        deployment: z.string().nullable().optional(),
        expires_at: z.string(),
        live: z.boolean(),
        registered_at: z.string(),
        worker_id: z.string(),
      })
      .passthrough()
  )
  .max(1_000)

const apiDeploymentsSchema = z
  .array(
    z
      .object({
        ...declarationSchema,
        declared_at: z.string(),
        name: z.string(),
        running: z.number().int().nonnegative(),
      })
      .passthrough()
  )
  .max(1_000)

function declaration(value: z.infer<z.ZodObject<typeof declarationSchema>>) {
  return {
    buckets: value.buckets,
    capabilities: value.capabilities.map((capability) => ({
      description: capability.description ?? null,
      file_extensions: capability.file_extensions ?? [],
      name: capability.name,
    })),
    kind: value.kind,
    last_seen_at: value.last_seen_at,
    package_version: value.package_version ?? null,
    scales_to_zero: value.scales_to_zero ?? false,
    store_ids: value.store_ids,
    worker_version: value.worker_version ?? null,
  }
}

const minute = 60 * 1000

function fixtureWorkers(
  kind: WorkspaceWorkerKind,
  scenario?: FixtureScenario
): WorkspaceWorkers {
  const source = readWorkspaceFixture(scenario)
  if (source.status === "unavailable") throw new Error(source.reason)
  const reference = Date.now()
  const at = (minutes: number) =>
    new Date(reference + minutes * minute).toISOString()
  if (kind === "postprocessing") {
    return {
      deployments: [
        {
          buckets: ["foundry-storage"],
          capabilities: [
            {
              description: "Stitch image tiles into a mosaic.",
              name: "mosaic_stitch",
            },
            {
              description:
                "Segment a sample-carrier photo into one image per sample position.",
              name: "carrier_segmentation",
            },
          ],
          declared_at: at(-60 * 24 * 3),
          kind: "postprocessing",
          last_seen_at: at(-60 * 5),
          name: "postprocessing",
          package_version: null,
          running: 0,
          scales_to_zero: true,
          store_ids: ["foundry"],
          worker_version: "0.2.0",
        },
      ],
      pods: [],
    }
  }
  const capabilities = [
    {
      description: "HDF5 files written by ScopeFoundry",
      file_extensions: [".h5"],
      name: "ScopeFoundryH5Ingestor",
    },
    { description: null, file_extensions: [".h5"], name: "H5Ingestor" },
    {
      description: "Images in common formats",
      file_extensions: [".png", ".jpg", ".tif"],
      name: "ImageIngestor",
    },
  ]
  return {
    deployments: [
      {
        buckets: ["foundry-storage"],
        capabilities,
        declared_at: at(-60 * 26),
        kind: "ingestion",
        last_seen_at: at(-2),
        name: "ingestion",
        package_version: "0.3.5",
        running: 1,
        scales_to_zero: true,
        store_ids: ["foundry"],
        worker_version: "0.5.0",
      },
    ],
    pods: [
      {
        buckets: ["foundry-storage"],
        capabilities,
        deployment: "ingestion",
        expires_at: at(8),
        kind: "ingestion",
        last_seen_at: at(-2),
        live: true,
        package_version: "0.3.5",
        registered_at: at(-60 * 26),
        scales_to_zero: true,
        store_ids: ["foundry"],
        worker_id: "ingestion-7d9f4-x2kq8",
        worker_version: "0.5.0",
      },
      {
        buckets: ["foundry-storage", "imaging-archive"],
        capabilities: capabilities.slice(1),
        deployment: null,
        expires_at: at(-60 * 3),
        kind: "ingestion",
        last_seen_at: at(-60 * 3 - 10),
        live: false,
        package_version: "0.3.4",
        registered_at: at(-60 * 20),
        scales_to_zero: false,
        store_ids: ["foundry", "imaging-archive"],
        worker_id: "lab-ingestion-worker",
        worker_version: "0.4.2",
      },
    ],
  }
}

export async function readWorkspaceWorkers(
  kind: WorkspaceWorkerKind,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceWorkers> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") return fixtureWorkers(kind, scenario)

  const client = createCrucibleClient(configuration, {
    privilegeMode: requireAdministratorView(),
  })
  const signal = crucibleRequestSignal(requestSignal)
  const [deploymentsResult, podsResult] = await Promise.all([
    client.GET("/workers/deployments", {
      params: { query: { kind } },
      signal,
    }),
    client.GET("/workers", { params: { query: { kind } }, signal }),
  ])
  if (!deploymentsResult.data) {
    throw new CrucibleResponseError(
      deploymentsResult.response,
      deploymentsResult.error
    )
  }
  if (!podsResult.data) {
    throw new CrucibleResponseError(podsResult.response, podsResult.error)
  }
  const deployments = apiDeploymentsSchema.safeParse(deploymentsResult.data)
  if (!deployments.success) {
    throw new CrucibleContractError(
      "worker deployments",
      deployments.error.issues
    )
  }
  const pods = apiPodsSchema.safeParse(podsResult.data)
  if (!pods.success) {
    throw new CrucibleContractError("workers", pods.error.issues)
  }
  return {
    deployments: deployments.data.map((deployment) => ({
      ...declaration(deployment),
      declared_at: deployment.declared_at,
      name: deployment.name,
      running: deployment.running,
    })),
    pods: pods.data.map((pod) => ({
      ...declaration(pod),
      deployment: pod.deployment ?? null,
      expires_at: pod.expires_at,
      live: pod.live,
      registered_at: pod.registered_at,
      worker_id: pod.worker_id,
    })),
  }
}
