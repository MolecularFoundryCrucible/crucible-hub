import "@tanstack/react-start/server-only"

import {
  hasHubSession,
  sessionApiFetch,
} from "@/server/crucible/hub-auth.server"
import { productionHubAuthReady } from "@/server/crucible/hub-auth-config.server"
import {
  readSecretSetting,
  serverApiUrlAllowed,
} from "@/server/crucible/deployment-settings.server"
import { signInRequiredMessage } from "@/server/crucible/request-error.server"
import {
  sharedSessionsRequested,
  sharedSessionsConfigured,
} from "@/server/crucible/hub-session-store.server"
import type { WorkspaceMode } from "@/data/crucible/workspace-source"

export type WorkspaceConfiguration =
  | { mode: "fixture" }
  | { mode: "api"; baseUrl: string; bearerToken?: string; fetch?: typeof fetch }
  | { mode: "unavailable"; reason: string }

export function readWorkspaceConfiguration(): WorkspaceConfiguration {
  if (process.env.HUB_DATA_SOURCE === "hub-auth") {
    const baseUrl = process.env.CRUCIBLE_API_BASE_URL
    if (!productionHubAuthReady()) {
      return {
        mode: "unavailable",
        reason: "Hub authentication is not configured for production.",
      }
    }
    if (sharedSessionsRequested() && !sharedSessionsConfigured()) {
      return {
        mode: "unavailable",
        reason: "Shared Hub sessions are not configured.",
      }
    }
    if (!baseUrl || !serverApiUrlAllowed(baseUrl)) {
      return {
        mode: "unavailable",
        reason: "Hub sign-in requires a trusted HTTPS API URL.",
      }
    }
    if (!readSecretSetting("HUB_AUTH_CLIENT_SECRET")) {
      return { mode: "unavailable", reason: "Hub sign-in is not configured." }
    }
    if (!hasHubSession())
      return {
        mode: "unavailable",
        reason: signInRequiredMessage,
      }
    return { mode: "api", baseUrl, fetch: sessionApiFetch() }
  }
  if (process.env.HUB_DATA_SOURCE === "fixture") {
    if (
      process.env.NODE_ENV === "production" &&
      process.env.HUB_ENABLE_FIXTURES !== "true"
    ) {
      return {
        mode: "unavailable",
        reason: "Fixture data requires HUB_ENABLE_FIXTURES in production.",
      }
    }
    return { mode: "fixture" }
  }
  if (process.env.HUB_DATA_SOURCE !== "api") {
    return {
      mode: "unavailable",
      reason:
        "Set HUB_DATA_SOURCE to fixture, api, or hub-auth to choose a data source.",
    }
  }

  if (process.env.NODE_ENV === "production") {
    return {
      mode: "unavailable",
      reason: "Development API-key access is disabled in production.",
    }
  }

  const baseUrl = process.env.CRUCIBLE_API_BASE_URL
  const bearerToken = readSecretSetting("CRUCIBLE_API_KEY")

  if (!baseUrl || !bearerToken) {
    return {
      mode: "unavailable",
      reason:
        "Local API mode requires CRUCIBLE_API_BASE_URL and CRUCIBLE_API_KEY.",
    }
  }

  if (!serverApiUrlAllowed(baseUrl)) {
    return {
      mode: "unavailable",
      reason:
        "CRUCIBLE_API_BASE_URL must use HTTPS or point to the local machine.",
    }
  }

  return { mode: "api", baseUrl, bearerToken }
}

export function readUploadsEnabled(mode: WorkspaceMode): boolean {
  if (mode === "fixture") return true
  return process.env.HUB_UPLOADS_ENABLED === "true"
}

export function readAccountPreferencesEnabled(mode: WorkspaceMode): boolean {
  if (mode === "fixture") {
    return process.env.HUB_ACCOUNT_PREFERENCES_ENABLED !== "false"
  }
  return process.env.HUB_ACCOUNT_PREFERENCES_ENABLED === "true"
}

export function readUploadIngestionEnabled(mode: WorkspaceMode): boolean {
  if (!readUploadsEnabled(mode)) return false
  if (mode === "fixture") return true
  return process.env.HUB_UPLOAD_INGESTION_ENABLED === "true"
}
