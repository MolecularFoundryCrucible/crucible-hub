import { describe, expect, it } from "vitest"

import type {
  WorkspaceStore,
  WorkspaceWorker,
} from "@/data/crucible/workspace-source"

import { storesWithoutLiveWorker } from "./workers-page"

const store = (id: string): WorkspaceStore => ({
  default: false,
  display_name: id,
  id,
})

const worker = (live: boolean, storeIds: string[]): WorkspaceWorker => ({
  buckets: [],
  capabilities: [],
  expires_at: "2026-11-30T12:00:00Z",
  kind: "ingestion",
  last_seen_at: "2026-11-30T11:58:00Z",
  live,
  registered_at: "2026-11-29T12:00:00Z",
  store_ids: storeIds,
  worker_id: `worker-${storeIds.join("-")}`,
})

describe("storesWithoutLiveWorker", () => {
  it("lists configured stores that only offline workers read", () => {
    expect(
      storesWithoutLiveWorker(
        [store("foundry"), store("archive")],
        [worker(true, ["foundry"]), worker(false, ["foundry", "archive"])]
      ).map((item) => item.id)
    ).toEqual(["archive"])
  })
})
