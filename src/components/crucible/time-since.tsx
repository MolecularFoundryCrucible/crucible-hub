import { useHydrated } from "@tanstack/react-router"

import { useViewerPresentation } from "@/hooks/use-viewer-presentation"
import {
  formatTimeSince,
  formatUtcDateTime,
  formatZonedDateTimeInZone,
  formatZonedLocalDateTime,
} from "@/lib/format"

/** Time since a moment, such as "2 min ago", with the exact time on hover. */
export function TimeSince({ value }: { value: string }) {
  const hydrated = useHydrated()
  const { timeZone } = useViewerPresentation()
  const exact = timeZone
    ? formatZonedDateTimeInZone(value, timeZone)
    : hydrated
      ? formatZonedLocalDateTime(value)
      : formatUtcDateTime(value)
  return (
    <time
      className="tabular-nums"
      dateTime={value}
      suppressHydrationWarning
      title={exact ?? undefined}
    >
      {hydrated ? formatTimeSince(value) : exact}
    </time>
  )
}
