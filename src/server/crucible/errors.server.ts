import "@tanstack/react-start/server-only"

import type {
  HubApiError,
  HubApiErrorKind,
  HubConflictCode,
  HubConflictField,
} from "@/data/crucible/errors"

type ErrorInput = {
  status?: number
  correlationId: string
  cancelled?: boolean
  timedOut?: boolean
  fieldErrors?: Record<string, string[]>
  retryAfterSeconds?: number
  conflictFields?: HubConflictField[]
  conflictCode?: HubConflictCode
  reauthenticationRequired?: boolean
  unavailable?: boolean
  message?: string
}

const statusKinds: Partial<Record<number, HubApiErrorKind>> = {
  400: "validation",
  401: "unauthenticated",
  403: "forbidden",
  404: "not-found",
  409: "conflict",
  412: "conflict",
  413: "validation",
  422: "validation",
  429: "rate-limited",
}

const messages: Record<HubApiErrorKind, string> = {
  unauthenticated: "Sign in is required.",
  "reauthentication-required": "Sign in again to continue.",
  forbidden: "You do not have permission to perform this action.",
  "not-found": "The requested Crucible resource was not found.",
  conflict: "The request conflicts with the current Crucible state.",
  validation: "Some request values are invalid.",
  "rate-limited": "Too many requests were made. Try again shortly.",
  cancelled: "The request was cancelled.",
  timeout: "Crucible did not respond in time.",
  upstream: "Crucible could not complete the request.",
  unavailable: "This isn't available on this Crucible server yet.",
  unexpected: "An unexpected error occurred.",
}

const conflictMessages: Partial<Record<HubConflictCode, string>> = {
  unknown_ingestor:
    "No worker offers this ingestor any more. Choose another ingestor or Auto-detect.",
  unknown_pipeline: "No worker offers this pipeline any more.",
}

export function toHubApiError(input: ErrorInput): HubApiError {
  const kind = input.cancelled
    ? "cancelled"
    : input.timedOut
      ? "timeout"
      : input.reauthenticationRequired
        ? "reauthentication-required"
        : input.unavailable || input.status === 501
          ? "unavailable"
          : input.status
            ? (statusKinds[input.status] ?? "upstream")
            : "unexpected"

  return {
    kind,
    message:
      input.message ??
      (input.conflictCode && conflictMessages[input.conflictCode]) ??
      (kind === "unavailable" && input.status === 501
        ? "This isn't turned on for this Crucible server."
        : messages[kind]),
    correlationId: input.correlationId,
    retryable: ["rate-limited", "timeout", "upstream", "unexpected"].includes(
      kind
    ),
    ...(input.fieldErrors ? { fieldErrors: input.fieldErrors } : {}),
    ...(input.retryAfterSeconds === undefined
      ? {}
      : { retryAfterSeconds: input.retryAfterSeconds }),
    ...(input.conflictFields ? { conflictFields: input.conflictFields } : {}),
    ...(input.conflictCode ? { conflictCode: input.conflictCode } : {}),
  }
}
