import { randomBytes } from "node:crypto"
import { afterEach, expect, it, vi } from "vitest"

import {
  createSessionAfterCallback,
  newSharedSession,
  readSession,
} from "./hub-session-store.server"

const rows = vi.hoisted(() => new Map<string, string>())

vi.mock("./hub-session-postgres.server", () => ({
  postgresSessionBackend: {
    get: async (key: string) => rows.get(key) ?? null,
    issueAfterLogin: async (input: { sessionKey: string; value: string }) => {
      rows.set(input.sessionKey, input.value)
      return true
    },
  },
  postgresSessionsConfigured: () => true,
  postgresSessionsRequested: () => true,
}))

afterEach(() => vi.unstubAllEnvs())

const newKey = (id: string) => `${id}:${randomBytes(32).toString("base64url")}`

it("signs a person out when their session's key was removed", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {})
  const inOneDay = new Date(Date.now() + 86_400_000).toISOString()
  vi.stubEnv("HUB_SESSION_KEYS", newKey("k1"))
  await createSessionAfterCallback(
    "login",
    "session",
    null,
    newSharedSession({
      access_expires_at: inOneDay,
      access_token: "access",
      refresh_expires_at: inOneDay,
      refresh_token: "refresh",
      token_type: "Bearer",
      user_unique_id: "account",
    })
  )
  expect(await readSession("session")).not.toBeNull()

  vi.stubEnv("HUB_SESSION_KEYS", newKey("k2"))
  expect(await readSession("session")).toBeNull()
})
