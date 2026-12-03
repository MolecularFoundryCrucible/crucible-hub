import { describe, expect, it } from "vitest"

import type {
  WorkspaceWorker,
  WorkspaceWorkerDeployment,
} from "@/data/crucible/workspace-source"

import { workerRows } from "./workers-page"

const declared = {
  buckets: [],
  capabilities: [],
  kind: "ingestion",
  last_seen_at: "2026-11-30T11:58:00Z",
  store_ids: [],
}

const deployment = (
  name: string,
  running: number,
  scalesToZero: boolean
): WorkspaceWorkerDeployment => ({
  ...declared,
  declared_at: "2026-11-29T12:00:00Z",
  name,
  running,
  scales_to_zero: scalesToZero,
})

const pod = (
  workerId: string,
  deploymentName: string | null
): WorkspaceWorker => ({
  ...declared,
  deployment: deploymentName,
  expires_at: "2026-11-30T12:08:00Z",
  live: false,
  registered_at: "2026-11-29T12:00:00Z",
  scales_to_zero: false,
  worker_id: workerId,
})

describe("workerRows", () => {
  it("groups pods under their deployment and tells idle from offline", () => {
    const rows = workerRows({
      deployments: [
        deployment("postprocessing", 0, true),
        deployment("ingestion", 1, true),
        deployment("legacy", 0, false),
      ],
      pods: [pod("ingestion-a", "ingestion"), pod("lab-worker", null)],
    })
    expect(rows.map((row) => [row.id, row.status, row.pods.length])).toEqual([
      ["deployment:ingestion", "running", 1],
      ["deployment:postprocessing", "idle", 0],
      ["deployment:legacy", "offline", 0],
      ["pod:lab-worker", "offline", 1],
    ])
  })
})
