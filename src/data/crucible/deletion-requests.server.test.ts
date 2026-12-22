import { afterEach, describe, expect, it, vi } from "vitest"

import { crucibleApiResponse } from "@/test/crucible-api-response"

import {
  readWorkspaceDeletionAudit,
  readWorkspaceDeletionRequests,
} from "./deletion-requests.server"

describe("workspace deletion request sources", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it("reads approved deletions of every deletable resource type", async () => {
    vi.stubEnv("NODE_ENV", "development")
    vi.stubEnv("HUB_DATA_SOURCE", "api")
    vi.stubEnv("CRUCIBLE_API_BASE_URL", "https://api.example.test")
    vi.stubEnv("CRUCIBLE_API_KEY", "local-test-key")
    const audit = (id: number, resource_type: string) => ({
      deleted_at: "2026-08-21T16:31:00Z",
      id,
      requester: null,
      requester_id: "requester",
      resource_id: `resource-${id}`,
      resource_type,
      reviewer: null,
      reviewer_id: "reviewer",
    })
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        crucibleApiResponse({
          items: [
            audit(1, "dataset"),
            audit(2, "sample"),
            audit(3, "project"),
            audit(4, "instrument"),
          ],
          limit: 50,
        })
      )
    )

    const page = await readWorkspaceDeletionAudit({
      direction: "desc",
      limit: 50,
      scope: "submitted",
    })

    expect(page.items.map((item) => item.resource_type)).toEqual([
      "dataset",
      "sample",
      "project",
      "instrument",
    ])
  })

  it("lists a withdrawn request and ignores capabilities it does not know", async () => {
    vi.stubEnv("NODE_ENV", "development")
    vi.stubEnv("HUB_DATA_SOURCE", "api")
    vi.stubEnv("CRUCIBLE_API_BASE_URL", "https://api.example.test")
    vi.stubEnv("CRUCIBLE_API_KEY", "local-test-key")
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        crucibleApiResponse({
          items: [
            {
              capabilities: { can_review: false, can_withdraw: false },
              id: 1,
              requester: null,
              requester_id: "requester",
              resource_mfid: "sample-1",
              reviewer: null,
              status: "withdrawn",
            },
          ],
          limit: 50,
        })
      )
    )

    const page = await readWorkspaceDeletionRequests({
      direction: "desc",
      limit: 50,
      privilegeMode: "normal",
      scope: "submitted",
      sort: "request_time",
    })

    expect(page.items.map((item) => item.status)).toEqual(["withdrawn"])
  })
})
