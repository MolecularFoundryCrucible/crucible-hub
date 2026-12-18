import "@tanstack/react-start/server-only"

import { parseTimestamp } from "@/lib/format"
import { dayEndUtc, dayStartUtc } from "@/lib/time-zone"
import { viewerTimeZone } from "@/server/crucible/time-zone.server"

/** Inclusive API creation bounds for calendar days in the viewer's zone. */
export function creationTimeBounds(filters: {
  createdFrom?: string
  createdTo?: string
}) {
  const timeZone = viewerTimeZone()
  return {
    ...(filters.createdFrom
      ? { creation_time_gte: dayStartUtc(filters.createdFrom, timeZone) }
      : {}),
    ...(filters.createdTo
      ? { creation_time_lte: dayEndUtc(filters.createdTo, timeZone) }
      : {}),
  }
}

export function createdWithin(
  creationTime: string | null | undefined,
  bounds: ReturnType<typeof creationTimeBounds>
) {
  if (!bounds.creation_time_gte && !bounds.creation_time_lte) return true
  const time = parseTimestamp(creationTime)?.getTime()
  if (time === undefined) return false
  return (
    (!bounds.creation_time_gte ||
      time >= Date.parse(bounds.creation_time_gte)) &&
    (!bounds.creation_time_lte || time <= Date.parse(bounds.creation_time_lte))
  )
}
