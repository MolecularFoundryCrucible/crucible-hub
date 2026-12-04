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
import type {
  WorkspaceDeploymentRemoval,
  WorkspaceWorkerDeploymentDetail,
  WorkspaceWorkerKind,
  WorkspaceWorkers,
} from "./workspace-source"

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

const apiDeploymentSchema = z
  .object({
    ...declarationSchema,
    declared_at: z.string(),
    name: z.string(),
    running: z.number().int().nonnegative(),
  })
  .passthrough()

const apiDeploymentsSchema = z.array(apiDeploymentSchema).max(1_000)

const apiRemovalSchema = z
  .object({
    deployment: z.string(),
    removed: z.boolean(),
    retired: z
      .array(
        z
          .object({
            failed: z.number().int().nonnegative(),
            kind: z.string(),
            name: z.string(),
          })
          .passthrough()
      )
      .optional(),
  })
  .passthrough()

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

export const fixtureMicroscopyIngestors = [
  {
    description: "Cryo-EM maps and image stacks",
    file_extensions: [".mrc"],
    name: "MrcIngestor",
  },
  {
    description: "Gatan DigitalMicrograph images",
    file_extensions: [".dm3", ".dm4"],
    name: "DmIngestor",
  },
  { description: null, file_extensions: [".emd"], name: "EmdIngestor" },
  { description: null, file_extensions: [".ser"], name: "SerIngestor" },
  {
    description: "Bruker EDX spectrum images",
    file_extensions: [".bcf"],
    name: "BcfIngestor",
  },
  {
    description: "Zeiss CZI microscopy images",
    file_extensions: [".czi"],
    name: "CziIngestor",
  },
  { description: null, file_extensions: [".sur"], name: "SurIngestor" },
  {
    description: "Rigaku SmartLab diffraction scans",
    file_extensions: [".ras"],
    name: "RigakuSmartlabIngestor",
  },
  {
    description: "FEI SEM images with their instrument metadata",
    file_extensions: [".tif"],
    name: "FeiSemIngestor",
  },
  { description: null, file_extensions: [".vms"], name: "KratosXpsIngestor" },
]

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
          name: "crucible.postprocessing-mosaic",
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
        capabilities: [
          ...capabilities.filter((item) => item.name !== "ImageIngestor"),
          ...fixtureMicroscopyIngestors,
        ],
        declared_at: at(-60 * 24 * 2),
        kind: "ingestion",
        last_seen_at: at(-60 * 6),
        name: "crucible.ingestion-large",
        package_version: "0.3.5",
        running: 0,
        scales_to_zero: true,
        store_ids: ["foundry"],
        worker_version: "0.5.0",
      },
      {
        buckets: ["foundry-storage"],
        capabilities,
        declared_at: at(-60 * 26),
        kind: "ingestion",
        last_seen_at: at(-2),
        name: "crucible.ingestion-small",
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
        deployment: "crucible.ingestion-small",
        expires_at: at(8),
        kind: "ingestion",
        last_seen_at: at(-2),
        live: true,
        package_version: "0.3.5",
        registered_at: at(-60 * 26),
        scales_to_zero: true,
        store_ids: ["foundry"],
        worker_id: "ingestion-small-7d9f4-x2kq8",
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
    deployments: deployments.data.map(toDeployment),
    pods: pods.data.map(toPod),
  }
}

function toDeployment(deployment: z.infer<typeof apiDeploymentSchema>) {
  return {
    ...declaration(deployment),
    declared_at: deployment.declared_at,
    name: deployment.name,
    running: deployment.running,
  }
}

function toPod(pod: z.infer<typeof apiPodsSchema>[number]) {
  return {
    ...declaration(pod),
    deployment: pod.deployment ?? null,
    expires_at: pod.expires_at,
    live: pod.live,
    registered_at: pod.registered_at,
    worker_id: pod.worker_id,
  }
}

export async function readWorkspaceWorkerDeployment(
  name: string,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceWorkerDeploymentDetail | null> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    for (const kind of ["ingestion", "postprocessing"] as const) {
      const workers = fixtureWorkers(kind, scenario)
      const deployment = workers.deployments.find((item) => item.name === name)
      if (deployment) {
        return {
          deployment,
          pods: workers.pods.filter((pod) => pod.deployment === name),
        }
      }
    }
    return null
  }

  const client = createCrucibleClient(configuration, {
    privilegeMode: requireAdministratorView(),
  })
  const signal = crucibleRequestSignal(requestSignal)
  const result = await client.GET("/workers/deployments/{name}", {
    params: { path: { name } },
    signal,
  })
  if (result.response.status === 404) return null
  if (!result.data) {
    throw new CrucibleResponseError(result.response, result.error)
  }
  const deployment = apiDeploymentSchema.safeParse(result.data)
  if (!deployment.success) {
    throw new CrucibleContractError(
      "worker deployment",
      deployment.error.issues
    )
  }
  const kind = deployment.data.kind
  const podsResult = await client.GET("/workers", {
    params: {
      query: {
        kind:
          kind === "ingestion" || kind === "postprocessing" ? kind : undefined,
      },
    },
    signal,
  })
  if (!podsResult.data) {
    throw new CrucibleResponseError(podsResult.response, podsResult.error)
  }
  const pods = apiPodsSchema.safeParse(podsResult.data)
  if (!pods.success) {
    throw new CrucibleContractError("workers", pods.error.issues)
  }
  return {
    deployment: toDeployment(deployment.data),
    pods: pods.data.filter((pod) => pod.deployment === name).map(toPod),
  }
}

export async function removeWorkspaceWorkerDeployment(
  name: string,
  scenario?: FixtureScenario,
  requestSignal?: AbortSignal
): Promise<WorkspaceDeploymentRemoval> {
  const configuration = readWorkspaceConfiguration()
  if (configuration.mode === "unavailable") {
    throw new Error(configuration.reason)
  }
  if (configuration.mode === "fixture") {
    readWorkspaceFixture(scenario)
    return { deployment: name, removed: true, retired: [] }
  }

  const client = createCrucibleClient(configuration, {
    privilegeMode: requireAdministratorView(),
  })
  const result = await client.DELETE("/workers/deployments/{name}", {
    params: { path: { name } },
    signal: crucibleRequestSignal(requestSignal),
  })
  if (!result.data) {
    throw new CrucibleResponseError(result.response, result.error)
  }
  const removal = apiRemovalSchema.safeParse(result.data)
  if (!removal.success) {
    throw new CrucibleContractError(
      "worker deployment removal",
      removal.error.issues
    )
  }
  return {
    deployment: removal.data.deployment,
    removed: removal.data.removed,
    retired: removal.data.retired ?? [],
  }
}
