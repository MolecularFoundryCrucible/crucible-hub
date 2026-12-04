import type { WorkspaceWorkerKind } from "@/data/crucible/workspace-source"

export const kindCopy = {
  ingestion: {
    capabilities: "Ingestors",
    capability: (count: number) =>
      count === 1 ? "1 ingestor" : `${count} ingestors`,
    empty: "No ingestion workers",
    label: "Ingestion",
    none: "No ingestors.",
    retired: (count: number) =>
      count === 1
        ? "1 waiting ingestion request failed."
        : `${count} waiting ingestion requests failed.`,
    waiting: "Ingestion requests wait in the queue until a worker takes them.",
  },
  postprocessing: {
    capabilities: "Pipelines",
    capability: (count: number) =>
      count === 1 ? "1 pipeline" : `${count} pipelines`,
    empty: "No post-processing workers",
    label: "Post-processing",
    none: "No pipelines.",
    retired: (count: number) =>
      count === 1
        ? "1 waiting post-processing run failed."
        : `${count} waiting post-processing runs failed.`,
    waiting:
      "Post-processing runs wait in the queue until a worker takes them.",
  },
} satisfies Record<WorkspaceWorkerKind, unknown>

export function deploymentLabel(name: string) {
  return name.slice(name.indexOf(".") + 1)
}

export function workerKind(kind: string): WorkspaceWorkerKind {
  return kind === "postprocessing" ? "postprocessing" : "ingestion"
}

export type WorkerStatus = "idle" | "offline" | "running"

export const workerStatusBadges = {
  idle: { label: "Idle", variant: "secondary" },
  offline: { label: "Offline", variant: "outline" },
  running: { label: "Running", variant: "success" },
} as const

export function workerStatus(
  running: boolean,
  scalesToZero: boolean
): WorkerStatus {
  return running ? "running" : scalesToZero ? "idle" : "offline"
}
