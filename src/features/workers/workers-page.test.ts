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
  it("groups pods under their deployment, tells idle from offline and shortens names", () => {
    const rows = workerRows({
      deployments: [
        deployment("lab.postprocessing", 0, true),
        deployment("lab.ingestion", 1, true),
        deployment("lab.legacy", 0, false),
        deployment("other.legacy", 0, false),
      ],
      pods: [pod("ingestion-a", "lab.ingestion"), pod("lab-worker", null)],
    })
    expect(rows.map((row) => [row.label, row.status, row.pods.length])).toEqual(
      [
        ["ingestion", "running", 1],
        ["postprocessing", "idle", 0],
        ["lab.legacy", "offline", 0],
        ["other.legacy", "offline", 0],
        ["lab-worker", "offline", 1],
      ]
    )
  })
})
