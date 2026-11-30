import { useHydrated } from "@tanstack/react-router"

import { formatTimeSince, formatZonedLocalDateTime } from "@/lib/format"

/** Time since a moment, such as "2 min ago", with the exact time on hover. */
export function TimeSince({ value }: { value: string }) {
  const hydrated = useHydrated()
  const exact = formatZonedLocalDateTime(value)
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
