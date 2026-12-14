import { accountLinkWaitMs } from "@/lib/timing"
import { windowClassBreakpoints } from "@/lib/window-class"

export const accountLinkOutcomes = [
  "linked",
  "verified",
  "retry",
  "cancelled",
  "expired",
  "failed",
  "limited",
  "linked-to-another-account",
  "provider-already-linked",
] as const

export type AccountLinkOutcome = (typeof accountLinkOutcomes)[number]

export const accountLinkChannel = "crucible-hub-account-link"

const attemptKey = "crucible-hub:account-link-attempt"
const popupKey = "crucible-hub:account-link-popup"

type AccountLinkAttempt = { id: string; providerKey: string; startedAt: number }

export type AccountLinkMessage = {
  attempt: string
  outcome: AccountLinkOutcome
}

export function isAccountLinkMessage(
  value: unknown,
  attempt: string
): value is AccountLinkMessage {
  if (typeof value !== "object" || value === null) return false
  const message = value as Record<string, unknown>
  return (
    message.attempt === attempt &&
    accountLinkOutcomes.some((outcome) => outcome === message.outcome)
  )
}

export function accountLinkAttempt(): AccountLinkAttempt | null {
  try {
    const value: unknown = JSON.parse(
      window.localStorage.getItem(attemptKey) ?? "null"
    )
    if (typeof value !== "object" || value === null) return null
    const attempt = value as Partial<AccountLinkAttempt>
    if (
      typeof attempt.id !== "string" ||
      typeof attempt.providerKey !== "string" ||
      typeof attempt.startedAt !== "number" ||
      Date.now() - attempt.startedAt > accountLinkWaitMs
    ) {
      return null
    }
    return attempt as AccountLinkAttempt
  } catch {
    return null
  }
}

export function endAccountLinkAttempt() {
  window.localStorage.removeItem(attemptKey)
}

// Phones open popups as tabs, so they keep the full-page redirect.
export function openAccountLinkPopup(providerKey: string) {
  if (
    window.matchMedia(
      `(width < ${windowClassBreakpoints.medium}), (pointer: coarse)`
    ).matches
  ) {
    return null
  }
  const attempt: AccountLinkAttempt = {
    id: crypto.randomUUID(),
    providerKey,
    startedAt: Date.now(),
  }
  window.localStorage.setItem(attemptKey, JSON.stringify(attempt))
  const popup = window.open(
    `/hub/account-link?${new URLSearchParams({ provider: providerKey })}`,
    "crucible-hub-account-link",
    "popup,width=520,height=720"
  )
  if (popup) return attempt.id
  endAccountLinkAttempt()
  return null
}

export function markAccountLinkPopup() {
  window.sessionStorage.setItem(popupKey, "true")
}

export function finishAccountLinkInPopup(outcome: AccountLinkOutcome) {
  const popup = window.sessionStorage.getItem(popupKey) === "true"
  window.sessionStorage.removeItem(popupKey)
  return postAccountLinkOutcome(outcome) || popup
}

export function postAccountLinkOutcome(outcome: AccountLinkOutcome) {
  const attempt = accountLinkAttempt()
  endAccountLinkAttempt()
  if (!attempt) return false
  const channel = new BroadcastChannel(accountLinkChannel)
  channel.postMessage({
    attempt: attempt.id,
    outcome,
  } satisfies AccountLinkMessage)
  channel.close()
  return true
}
