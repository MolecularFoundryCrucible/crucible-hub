import "@tanstack/react-start/server-only"

import { getResponseHeader } from "@tanstack/react-start/server"
import createClient from "openapi-fetch"

import type { WorkspacePrivilegeMode } from "@/data/crucible/privilege-mode"
import type { paths } from "@/generated/crucible-api"

import {
  readGlobalPrivilegeMode,
  requireAdministratorView,
} from "./privilege-mode.server"

type ClientConfiguration = {
  baseUrl: string
  bearerToken?: string
  fetch?: typeof globalThis.fetch
}

type ClientAuthority = {
  privilegeMode?: WorkspacePrivilegeMode | null
  elevationProbe?: boolean
}

class CruciblePrivilegeModeError extends Error {
  constructor(
    readonly requestedMode: WorkspacePrivilegeMode,
    readonly appliedMode: string | null
  ) {
    super("The Crucible API did not apply the requested privilege mode.")
    this.name = "CruciblePrivilegeModeError"
  }
}

function hubRequestId() {
  try {
    const id = getResponseHeader("X-Correlation-ID")
    return typeof id === "string" ? id : undefined
  } catch {
    return undefined
  }
}

export function createCrucibleClient(
  { baseUrl, bearerToken, fetch }: ClientConfiguration,
  authority: ClientAuthority = {}
) {
  if (authority.privilegeMode === "elevated" && !authority.elevationProbe) {
    requireAdministratorView()
  }
  const privilegeMode =
    authority.privilegeMode === null
      ? null
      : (authority.privilegeMode ?? readGlobalPrivilegeMode())
  const requestId = hubRequestId()
  const client = createClient<paths>({
    baseUrl,
    fetch,
    headers: {
      ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
      ...(requestId ? { "X-Request-ID": requestId } : {}),
      ...(privilegeMode ? { "Crucible-Privilege-Mode": privilegeMode } : {}),
    },
  })
  if (privilegeMode !== null) {
    client.use({
      onResponse({ response }) {
        const appliedMode = response.headers.get("Crucible-Privilege-Mode")
        if (
          (response.ok && appliedMode !== privilegeMode) ||
          (appliedMode !== null && appliedMode !== privilegeMode)
        ) {
          throw new CruciblePrivilegeModeError(privilegeMode, appliedMode)
        }
      },
    })
  }
  return client
}
