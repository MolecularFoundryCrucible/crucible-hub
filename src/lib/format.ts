const byteUnits = ["kB", "MB", "GB", "TB"] as const

export function formatBytes(bytes: number | null | undefined) {
  if (bytes == null) return "Unknown"
  if (bytes < 1_000) return `${bytes} B`
  let value = bytes / 1_000
  let unit = 0
  while (Number(value.toFixed(1)) >= 1_000 && unit < byteUnits.length - 1) {
    value /= 1_000
    unit += 1
  }
  return `${value.toFixed(1)} ${byteUnits[unit]}`
}

const sizeUnits: Record<string, number> = {
  b: 1,
  k: 1_000,
  kb: 1_000,
  m: 1_000_000,
  mb: 1_000_000,
  g: 1_000_000_000,
  gb: 1_000_000_000,
  t: 1_000_000_000_000,
  tb: 1_000_000_000_000,
}

/** Bytes for a size such as "500 kB" or "1.5 GB" in decimal units, or undefined. */
export function parseSize(value: string) {
  const match = /^\s*(\d+(?:\.\d+)?)\s*([a-z]+)\s*$/i.exec(value)
  const unit = match ? sizeUnits[match[2]!.toLowerCase()] : undefined
  if (!match || unit === undefined) return undefined
  const bytes = Math.round(Number(match[1]) * unit)
  return Number.isSafeInteger(bytes) ? bytes : undefined
}

const sizeInputUnits = [
  ["TB", 1_000_000_000_000],
  ["GB", 1_000_000_000],
  ["MB", 1_000_000],
  ["kB", 1_000],
] as const

/** A size in bytes as exact input text in its largest decimal unit, such as "1.5 GB". */
export function formatSizeInput(bytes: number) {
  const [label, unit] = sizeInputUnits.find(
    ([, factor]) => bytes >= factor
  ) ?? ["B", 1]
  return `${Number((bytes / unit).toFixed(12))} ${label}`
}

const timestampPattern =
  /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}(?::?\d{2})?)?$/

const localDateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  hour: "2-digit",
  hourCycle: "h23",
  minute: "2-digit",
  month: "short",
  year: "numeric",
})

const zonedLocalDateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  hour: "2-digit",
  hourCycle: "h23",
  minute: "2-digit",
  month: "short",
  timeZoneName: "short",
  year: "numeric",
})

const utcDateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  hour: "2-digit",
  hourCycle: "h23",
  minute: "2-digit",
  month: "short",
  timeZone: "UTC",
  timeZoneName: "short",
  year: "numeric",
})

const calendarDateFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
})

export function parseTimestamp(value: string | null | undefined) {
  if (!value) return null
  const match = timestampPattern.exec(value)
  if (!match) return null
  const [, calendarDate, hourMinute, seconds, fraction, offset] = match
  const normalizedFraction = fraction
    ? `.${fraction.slice(0, 3).padEnd(3, "0")}`
    : ""
  const normalizedOffset =
    !offset || offset === "Z"
      ? "Z"
      : offset.length === 3
        ? `${offset}:00`
        : offset.length === 5
          ? `${offset.slice(0, 3)}:${offset.slice(3)}`
          : offset
  const normalizedValue = `${calendarDate}T${hourMinute}${seconds ? `:${seconds}${normalizedFraction}` : ""}${normalizedOffset}`
  const date = new Date(normalizedValue)
  return Number.isNaN(date.getTime()) ? null : date
}

function formatStandardDateTime(value: string, formatter: Intl.DateTimeFormat) {
  const date = parseTimestamp(value)
  return date ? formatter.format(date) : value
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "Unknown"
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00Z`)
    if (!Number.isNaN(date.getTime())) return calendarDateFormatter.format(date)
  }
  return formatStandardDateTime(value, localDateTimeFormatter)
}

export function formatLocalDateTime(value: string | null | undefined) {
  if (!value) return null
  return formatStandardDateTime(value, localDateTimeFormatter)
}

export function formatZonedLocalDateTime(value: string | null | undefined) {
  if (!value) return null
  return formatStandardDateTime(value, zonedLocalDateTimeFormatter)
}

export function formatUtcDateTime(value: string | null | undefined) {
  if (!value) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00Z`)
    if (!Number.isNaN(date.getTime())) return calendarDateFormatter.format(date)
  }
  return formatStandardDateTime(value, utcDateTimeFormatter)
}

function padDateTimePart(value: number) {
  return value.toString().padStart(2, "0")
}

export function currentLocalDateTimeInput(date = new Date()) {
  return `${date.getFullYear()}-${padDateTimePart(date.getMonth() + 1)}-${padDateTimePart(date.getDate())}T${padDateTimePart(date.getHours())}:${padDateTimePart(date.getMinutes())}`
}

export function timestampToLocalInput(value: string | null | undefined) {
  if (!value) return ""
  const date = parseTimestamp(value)
  if (!date) return ""
  return `${date.getFullYear()}-${padDateTimePart(date.getMonth() + 1)}-${padDateTimePart(date.getDate())}T${padDateTimePart(date.getHours())}:${padDateTimePart(date.getMinutes())}:${padDateTimePart(date.getSeconds())}`
}

export function isValidLocalDateTime(value: string) {
  if (value === "") return true
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(
    value
  )
  if (!match) return false
  const [, year, month, day, hour, minute, second = "0"] = match
  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second)
  )
  return (
    !Number.isNaN(date.getTime()) &&
    date.getFullYear() === Number(year) &&
    date.getMonth() === Number(month) - 1 &&
    date.getDate() === Number(day) &&
    date.getHours() === Number(hour) &&
    date.getMinutes() === Number(minute) &&
    date.getSeconds() === Number(second)
  )
}

export function localDateTimeToUtc(value: string) {
  if (value === "") return null
  if (!isValidLocalDateTime(value)) {
    throw new RangeError("Invalid local date and time")
  }
  return new Date(value).toISOString()
}

const localDateFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  year: "numeric",
})

function startOfLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function formatRecentActivity(
  value: string | null | undefined,
  now = new Date(),
  timeZone?: string
) {
  const date = parseTimestamp(value)
  if (!date) return null
  if (now.getTime() - date.getTime() < 60 * 60 * 1000) {
    return "Last hour"
  }
  const days = timeZone
    ? zonedDayNumber(now, timeZone) - zonedDayNumber(date, timeZone)
    : Math.round(
        (startOfLocalDay(now).getTime() - startOfLocalDay(date).getTime()) /
          (24 * 60 * 60 * 1000)
      )
  if (days <= 0) return "Today"
  if (days === 1) return "Yesterday"
  if (days < 7) return `${days} days ago`
  return (
    timeZone ? zonedFormatter("date", timeZone) : localDateFormatter
  ).format(date)
}

const zonedFormatters = new Map<string, Intl.DateTimeFormat>()

function zonedFormatter(
  kind: "date" | "dateTime" | "zonedDateTime",
  timeZone: string
) {
  const key = `${kind}:${timeZone}`
  let formatter = zonedFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      day: "numeric",
      month: "short",
      timeZone,
      year: "numeric",
      ...(kind === "date"
        ? {}
        : { hour: "2-digit", hourCycle: "h23", minute: "2-digit" }),
      ...(kind === "zonedDateTime" ? { timeZoneName: "short" } : {}),
    })
    zonedFormatters.set(key, formatter)
  }
  return formatter
}

const dayNumberFormatters = new Map<string, Intl.DateTimeFormat>()

function zonedDayNumber(date: Date, timeZone: string) {
  let formatter = dayNumberFormatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      day: "numeric",
      month: "numeric",
      timeZone,
      year: "numeric",
    })
    dayNumberFormatters.set(timeZone, formatter)
  }
  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value])
  )
  return (
    Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) /
    (24 * 60 * 60 * 1000)
  )
}

export function formatCalendarDate(
  value: string | null | undefined,
  timeZone?: string
) {
  const date = parseTimestamp(value)
  if (!date) return null
  return (
    timeZone ? zonedFormatter("date", timeZone) : localDateFormatter
  ).format(date)
}

export function formatDateInZone(
  value: string | null | undefined,
  timeZone: string
) {
  if (!value) return "Unknown"
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDate(value)
  return formatStandardDateTime(value, zonedFormatter("dateTime", timeZone))
}

export function formatZonedDateTimeInZone(
  value: string | null | undefined,
  timeZone: string
) {
  if (!value) return null
  return formatStandardDateTime(
    value,
    zonedFormatter("zonedDateTime", timeZone)
  )
}

export function formatTimeSince(value: string, now = new Date()) {
  const date = parseTimestamp(value)
  if (!date) return null
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000)
  if (minutes < 1) return "Just now"
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  return localDateFormatter.format(date)
}
