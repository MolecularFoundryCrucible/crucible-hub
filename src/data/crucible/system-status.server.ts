import "@tanstack/react-start/server-only"

import { serverApiUrlAllowed } from "@/server/crucible/deployment-settings.server"
import { createCrucibleClient } from "@/server/crucible/client.server"
import { crucibleRequestSignal } from "@/server/crucible/request-signal.server"
import { hubBuild } from "@/lib/build-info"

import type { SystemStatus } from "./system-status"
import { readWorkspaceConfiguration } from "./workspace-config.server"

const CACHE_TTL_MS = 15_000
const MIN_REFRESH_MS = 5_000
let cachedStatus: { status: SystemStatus; expiresAt: number } | null = null

function hubStatus(): SystemStatus["hub"] {
  return { revision: hubBuild.commit, version: hubBuild.version }
}

export function clearSystemStatusCache() {
  cachedStatus = null
}

function readFixtureSystemStatus(): SystemStatus {
  return {
    status: "ok",
    hub: hubStatus(),
    api: {
      status: "ok",
      version: "0.1.0-fixture",
      commit: "fixture-head",
      branch: "main",
      latencyMs: 1,
    },
    database: {
      status: "ok",
      latencyMs: 1,
      schemaRevisions: ["20260401_01_fixture"],
    },
    timestamp: new Date().toISOString(),
  }
}

function unreachableStatus(latencyMs?: number, url?: string): SystemStatus {
  return {
    status: "unreachable",
    hub: hubStatus(),
    api: {
      status: "unreachable",
      url,
      latencyMs,
    },
    database: {
      status: "unknown",
      latencyMs: null,
      schemaRevisions: [],
    },
    timestamp: new Date().toISOString(),
  }
}

function readStatusConfiguration() {
  if (process.env.HUB_DATA_SOURCE === "hub-auth") {
    const baseUrl = process.env.CRUCIBLE_API_BASE_URL
    return baseUrl && serverApiUrlAllowed(baseUrl)
      ? {
          mode: "api" as const,
          baseUrl,
          publicUrl: process.env.HUB_AUTH_PUBLIC_API_URL ?? baseUrl,
        }
      : { mode: "unavailable" as const }
  }
  const configuration = readWorkspaceConfiguration()
  return configuration.mode === "api"
    ? { ...configuration, publicUrl: configuration.baseUrl }
    : configuration
}

export async function readSystemStatus(
  requestSignal?: AbortSignal,
  bypassCache = false
): Promise<SystemStatus> {
  const now = Date.now()
  if (cachedStatus && now < cachedStatus.expiresAt) {
    const age = now - (cachedStatus.expiresAt - CACHE_TTL_MS)
    if (!bypassCache || age < MIN_REFRESH_MS) return cachedStatus.status
  }

  const configuration = readStatusConfiguration()
  if (configuration.mode === "fixture") {
    const fixture = readFixtureSystemStatus()
    cachedStatus = { status: fixture, expiresAt: now + CACHE_TTL_MS }
    return fixture
  }

  if (configuration.mode === "unavailable") {
    const unavailableStatus = unreachableStatus()
    return unavailableStatus
  }

  if (!configuration.baseUrl) {
    const unavailableStatus = unreachableStatus()
    return unavailableStatus
  }

  const client = createCrucibleClient(
    { baseUrl: configuration.baseUrl },
    { privilegeMode: null }
  )

  const startTime = Date.now()
  try {
    const result = await client.GET("/health/ready", {
      signal: crucibleRequestSignal(requestSignal),
    })
    const latencyMs = Math.round(Date.now() - startTime)

    if (result.data) {
      const status: SystemStatus = {
        status: result.data.status,
        hub: hubStatus(),
        api: {
          status: result.data.status,
          url: configuration.publicUrl,
          version: result.data.build.api_version,
          commit: result.data.build.git_commit ?? undefined,
          branch: result.data.build.branch ?? undefined,
          latencyMs,
        },
        database: {
          status: result.data.database.status,
          latencyMs: result.data.database.latency_ms,
          schemaRevisions: result.data.database.schema_revisions,
        },
        timestamp: new Date().toISOString(),
      }
      cachedStatus = { status, expiresAt: Date.now() + CACHE_TTL_MS }
      return status
    }

    const errorPayload = result.error as unknown
    if (
      typeof errorPayload === "object" &&
      errorPayload !== null &&
      "database" in errorPayload
    ) {
      const errorData = result.error as {
        status?: "ok" | "degraded"
        build?: {
          api_version?: string
          git_commit?: string | null
          branch?: string | null
        }
        database?: {
          status?: "ok" | "error"
          latency_ms?: number | null
          schema_revisions?: string[]
        }
      }
      const status: SystemStatus = {
        status: "degraded",
        hub: hubStatus(),
        api: {
          status: "degraded",
          url: configuration.publicUrl,
          version: errorData.build?.api_version,
          commit: errorData.build?.git_commit ?? undefined,
          branch: errorData.build?.branch ?? undefined,
          latencyMs,
        },
        database: {
          status: errorData.database?.status ?? "error",
          latencyMs: errorData.database?.latency_ms ?? null,
          schemaRevisions: errorData.database?.schema_revisions ?? [],
        },
        timestamp: new Date().toISOString(),
      }
      cachedStatus = { status, expiresAt: Date.now() + CACHE_TTL_MS }
      return status
    }

    const status = unreachableStatus(latencyMs)
    cachedStatus = { status, expiresAt: Date.now() + CACHE_TTL_MS }
    return status
  } catch (error) {
    if (requestSignal?.aborted) throw error
    const status = unreachableStatus(
      Math.round(Date.now() - startTime),
      configuration.publicUrl
    )
    cachedStatus = { status, expiresAt: Date.now() + CACHE_TTL_MS }
    return status
  }
}
