import { z } from "zod"

import { formatSizeInput, parseSize } from "@/lib/format"

export const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the YYYY-MM-DD date format.")
  .refine((value) => {
    const [year = 0, month = 0, day = 0] = value.split("-").map(Number)
    const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
    const daysInMonth = [
      31,
      leapYear ? 29 : 28,
      31,
      30,
      31,
      30,
      31,
      31,
      30,
      31,
      30,
      31,
    ]
    return year > 0 && day >= 1 && day <= (daysInMonth[month - 1] ?? 0)
  }, "Enter a real calendar date.")

export const collectionFilterFields = {
  visibility: z.enum(["all", "public", "private"]).optional(),
  createdFrom: dateOnlySchema.optional(),
  createdTo: dateOnlySchema.optional(),
}

export const collectionFiltersSchema = z
  .object(collectionFilterFields)
  .superRefine((filters, context) => {
    if (
      filters.createdFrom &&
      filters.createdTo &&
      filters.createdFrom > filters.createdTo
    ) {
      context.addIssue({
        code: "custom",
        message: "The start date must not be after the end date.",
        path: ["createdTo"],
      })
    }
  })

export type CollectionFilters = z.infer<typeof collectionFiltersSchema>

/** The created-date bounds, or neither when the range is inverted. */
export function createdRange(filters: {
  createdFrom?: string
  createdTo?: string
}) {
  const { createdFrom, createdTo } = filters
  return createdFrom && createdTo && createdFrom > createdTo
    ? { createdFrom: undefined, createdTo: undefined }
    : { createdFrom, createdTo }
}

export function normalizeCollectionFilters(
  filters: CollectionFilters = {}
): CollectionFilters {
  const parsed = collectionFiltersSchema.parse(filters)
  return {
    ...(parsed.visibility && parsed.visibility !== "all"
      ? { visibility: parsed.visibility }
      : {}),
    ...(parsed.createdFrom ? { createdFrom: parsed.createdFrom } : {}),
    ...(parsed.createdTo ? { createdTo: parsed.createdTo } : {}),
  }
}

const sizeBoundSchema = z
  .string()
  .max(32)
  .transform((value, context) => {
    const bytes = parseSize(value)
    if (bytes === undefined) {
      context.addIssue({
        code: "custom",
        message: "Enter a size such as 500 kB, 20 MB, or 1.5 GB.",
      })
      return z.NEVER
    }
    return bytes
  })
  .optional()

/** Dataset size bounds typed as text such as "20 MB", parsed to bytes. */
export const sizeBoundFields = {
  sizeMax: sizeBoundSchema,
  sizeMin: sizeBoundSchema,
}

export function validateSizeBounds(
  bounds: { sizeMax?: number; sizeMin?: number },
  context: z.RefinementCtx
) {
  if (
    bounds.sizeMin !== undefined &&
    bounds.sizeMax !== undefined &&
    bounds.sizeMin > bounds.sizeMax
  ) {
    context.addIssue({
      code: "custom",
      message: "The largest size must not be smaller than the smallest.",
      path: ["sizeMax"],
    })
  }
}

export const sizeBoundsSchema = z
  .object(sizeBoundFields)
  .superRefine(validateSizeBounds)

/** Valid size bounds in bytes from their typed text, dropping invalid ones. */
export function sizeBoundsFilter(bounds: {
  sizeMax?: string
  sizeMin?: string
}) {
  const parsed = sizeBoundsSchema.safeParse(bounds)
  return parsed.success ? parsed.data : {}
}

/** Size bounds as canonical text for a URL, such as "20 MB". */
export function sizeBoundsSearch(bounds: {
  sizeMax?: number
  sizeMin?: number
}) {
  return {
    sizeMax:
      bounds.sizeMax === undefined
        ? undefined
        : formatSizeInput(bounds.sizeMax),
    sizeMin:
      bounds.sizeMin === undefined
        ? undefined
        : formatSizeInput(bounds.sizeMin),
  }
}
