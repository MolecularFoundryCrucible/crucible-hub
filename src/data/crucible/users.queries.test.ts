import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vitest"

import { identityScope } from "./query-keys"
import { getWorkspaceUsers } from "./users.functions"
import { usersCursorQueryOptions } from "./users.queries"

vi.mock("./users.functions", () => ({
  getWorkspaceUserDetail: vi.fn(),
  getWorkspaceUsers: vi.fn(async ({ data }: { data: { cursor?: string } }) => {
    vi.advanceTimersByTime(1000)
    return {
      data: {
        items: [],
        limit: 1,
        nextCursor: data.cursor ? null : "page-2",
        total: 2,
      },
      status: "ok",
    }
  }),
}))

describe("users cursor query", () => {
  it("sends the first page's activity cutoff with the next pages", async () => {
    vi.useFakeTimers({ now: 0 })
    await new QueryClient().fetchInfiniteQuery({
      ...usersCursorQueryOptions(identityScope("hosted", "admin"), {
        activity: "active_30",
        limit: 1,
      }),
      pages: 2,
    })
    vi.useRealTimers()

    expect(
      vi
        .mocked(getWorkspaceUsers)
        .mock.calls.map(([input]) => [input.data.cursor, input.data.activityAt])
    ).toEqual([
      [undefined, 0],
      ["page-2", 0],
    ])
  })
})
