import { afterEach, describe, expect, it, vi } from "vitest"

import { readWorkspaceConfiguration } from "@/data/crucible/workspace-config.server"
import { readWorkspaceFixture } from "@/data/crucible/workspace-fixture.server"

describe("workspace fixture adapter", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("fails closed in production", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("HUB_ENABLE_FIXTURES", "")

    const source = readWorkspaceFixture()

    expect(source.status).toBe("unavailable")
  })

  it("reports fixture mode unavailable in production without the opt-in", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("HUB_DATA_SOURCE", "fixture")
    vi.stubEnv("HUB_ENABLE_FIXTURES", "")
    expect(readWorkspaceConfiguration().mode).toBe("unavailable")

    vi.stubEnv("HUB_ENABLE_FIXTURES", "true")
    expect(readWorkspaceConfiguration().mode).toBe("fixture")
  })

  it("allows an explicit production preview", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("HUB_ENABLE_FIXTURES", "true")

    const source = readWorkspaceFixture()

    expect(source.status).toBe("ready")
  })

  it("rejects non-default scenarios in production previews", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("HUB_ENABLE_FIXTURES", "true")

    expect(readWorkspaceFixture("empty").status).toBe("unavailable")
  })
})
