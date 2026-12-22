export type StatusTone =
  "destructive" | "info" | "outline" | "secondary" | "success" | "warning"

/** Kinds of record whose statuses read and color differently. */
export type StatusDomain =
  | "database"
  | "deletion-request"
  | "ingestion"
  | "join-request"
  | "resource"
  | "service"

type StatusEntry = { label?: string; tone: StatusTone }

const catalogue: Record<StatusDomain, Partial<Record<string, StatusEntry>>> = {
  database: {
    error: { tone: "destructive" },
    ok: { label: "Connected", tone: "success" },
    unknown: { tone: "warning" },
  },
  "deletion-request": {
    approved: { tone: "success" },
    pending: { tone: "warning" },
    rejected: { tone: "destructive" },
    withdrawn: { tone: "outline" },
  },
  "join-request": {
    approved: { tone: "success" },
    pending: { tone: "warning" },
    rejected: { tone: "destructive" },
    withdrawn: { tone: "outline" },
  },
  ingestion: {
    complete: { label: "Completed", tone: "success" },
    completed: { label: "Completed", tone: "success" },
    error: { label: "Failed", tone: "destructive" },
    failed: { label: "Failed", tone: "destructive" },
    "in progress": { label: "Running", tone: "info" },
    pending: { label: "Waiting", tone: "info" },
    processing: { label: "Running", tone: "info" },
    queued: { label: "Waiting", tone: "info" },
    requested: { label: "Waiting", tone: "info" },
    retrying: { tone: "warning" },
    running: { label: "Running", tone: "info" },
    success: { label: "Completed", tone: "success" },
  },
  resource: {
    active: { tone: "success" },
    approved: { tone: "success" },
    archived: { tone: "secondary" },
    closed: { tone: "secondary" },
    completed: { tone: "secondary" },
    decommissioned: { tone: "destructive" },
    degraded: { tone: "warning" },
    draft: { tone: "secondary" },
    error: { tone: "destructive" },
    failed: { tone: "destructive" },
    maintenance: { tone: "warning" },
    pending: { tone: "warning" },
    ready: { tone: "success" },
    rejected: { tone: "destructive" },
  },
  service: {
    degraded: { tone: "warning" },
    ok: { label: "Operational", tone: "success" },
    unreachable: { tone: "destructive" },
  },
}

function statusKey(status: string) {
  return status
    .trim()
    .toLowerCase()
    .replace(/[-_\s]+/g, " ")
}

/** The sentence-case label for an API status, e.g. `in_progress` as "In progress". */
export function statusLabel(domain: StatusDomain, status: string) {
  const key = statusKey(status)
  const label = catalogue[domain][key]?.label ?? key
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function statusTone(domain: StatusDomain, status: string): StatusTone {
  return catalogue[domain][statusKey(status)]?.tone ?? "outline"
}

const activeIngestionLabels = new Set(["Waiting", "Running", "Retrying"])

/** Whether an ingestion or pipeline status still has work to do. */
export function isActiveIngestionStatus(status: string) {
  return activeIngestionLabels.has(statusLabel("ingestion", status))
}
