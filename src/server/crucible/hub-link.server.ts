import "@tanstack/react-start/server-only"

import { createHash, randomBytes, timingSafeEqual } from "node:crypto"

import {
  hubIssuerMatches,
  hubClientPost,
  hubLinkCallbackUri,
  hubSessionAccessToken,
  hubSessionId,
  hubSharedSessions,
} from "./hub-auth.server"
import { readLink, saveLink, takeLink } from "./hub-session-store.server"
import type { SharedLink } from "./hub-session-store.server"
import { CrucibleResponseError } from "./request-error.server"

const linkLifetime = 10 * 60 * 1000

const linksKey = Symbol.for("crucible.hub.auth.local-links")
const globals = globalThis as typeof globalThis & {
  [linksKey]?: Map<string, SharedLink>
}
const localLinks = (globals[linksKey] ??= new Map())

export type HubLinkCallbackOutcome =
  | "linked"
  | "verified"
  | "retry"
  | "cancelled"
  | "expired"
  | "failed"
  | "linked-to-another-account"
  | "provider-already-linked"
  | "signed-out"

function randomValue() {
  return randomBytes(32).toString("base64url")
}

async function storeLink(sessionId: string, link: SharedLink) {
  if (hubSharedSessions()) await saveLink(sessionId, link)
  else localLinks.set(sessionId, link)
}

async function pendingLink(sessionId: string) {
  const link = hubSharedSessions()
    ? await readLink(sessionId)
    : (localLinks.get(sessionId) ?? null)
  if (!link) return null
  if (link.expiresAt <= Date.now()) {
    await endLink(sessionId)
    return null
  }
  return link
}

async function endLink(sessionId: string) {
  if (hubSharedSessions()) await takeLink(sessionId)
  else localLinks.delete(sessionId)
}

function refusalOutcome(code: string | undefined) {
  if (code === "linked_to_another_account") return "linked-to-another-account"
  if (code === "provider_already_linked") return "provider-already-linked"
  return null
}

function stateMatches(expected: string, actual: string) {
  const left = Buffer.from(expected)
  const right = Buffer.from(actual)
  return left.length === right.length && timingSafeEqual(left, right)
}

export async function createHubLink(providerKey: string, popup = false) {
  const sessionId = hubSessionId()
  for (const [id, link] of localLinks) {
    if (link.expiresAt <= Date.now()) localLinks.delete(id)
  }
  const state = randomValue()
  const verifier = randomValue()
  await storeLink(sessionId, {
    state,
    verifier,
    providerKey,
    expiresAt: Date.now() + linkLifetime,
    ...(popup ? { popup } : {}),
  })
  return {
    callbackUri: hubLinkCallbackUri(),
    challenge: createHash("sha256").update(verifier).digest("base64url"),
    state,
  }
}

export async function hubLinkOpenedInPopup() {
  try {
    return (await pendingLink(hubSessionId()))?.popup === true
  } catch {
    return false
  }
}

export async function finishHubLinkCallback(input: {
  code: string | null
  error: string | null
  iss: string | null
  state: string | null
}): Promise<HubLinkCallbackOutcome> {
  let sessionId: string
  try {
    sessionId = hubSessionId()
  } catch {
    return "signed-out"
  }
  const link = await pendingLink(sessionId)
  if (!link) return "expired"
  if (!input.state || !stateMatches(link.state, input.state)) return "failed"
  await endLink(sessionId)
  if (!hubIssuerMatches(input.iss)) return "failed"
  if (input.error !== null) {
    if (input.error === "login_required") return "retry"
    if (input.error === "access_denied") return "cancelled"
    return refusalOutcome(input.error) ?? "failed"
  }
  if (!input.code) return "failed"
  const response = await hubClientPost("/oauth/link/confirm", {
    code: input.code,
    code_verifier: link.verifier,
    redirect_uri: hubLinkCallbackUri(),
    session_token: await hubSessionAccessToken(),
  })
  if (response.status === 201) return "linked"
  if (response.ok) return "verified"
  if (response.status === 401) return "expired"
  const body: unknown = await response.json().catch(() => undefined)
  return (
    refusalOutcome(new CrucibleResponseError(response, body).conflictCode) ??
    "failed"
  )
}

export async function cancelHubLink() {
  await endLink(hubSessionId())
}
