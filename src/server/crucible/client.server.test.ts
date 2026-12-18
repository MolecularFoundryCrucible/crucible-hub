import { setResponseHeader } from "@tanstack/react-start/server"
import { expect, it, vi } from "vitest"

import { createCrucibleClient } from "./client.server"
import { startRequestScope } from "@/test/start-request"

it("sends the Hub correlation ID to the API as X-Request-ID", async () => {
  const fetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(Response.json({}))
  )
  await startRequestScope("https://hub.example.test/hub/data").run(async () => {
    setResponseHeader("X-Correlation-ID", "hub-request-1")
    await createCrucibleClient(
      { baseUrl: "https://api.example.test", fetch },
      { privilegeMode: null }
    ).GET("/account")
  })
  const request = fetch.mock.calls[0]?.[0] as Request
  expect(request.headers.get("X-Request-ID")).toBe("hub-request-1")
})
