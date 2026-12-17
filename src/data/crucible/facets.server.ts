import "@tanstack/react-start/server-only"

import type { components } from "@/generated/crucible-api"

import type { SortDirection } from "./collection-query"
import type {
  FacetField,
  FacetSort,
  WorkspaceFacetBucket,
  WorkspaceFacetPage,
} from "./facets"
import { fixtureCursorPage } from "./pagination"
import { safeOwner } from "./resources.server"

export function facetBuckets(values: readonly (string | null | undefined)[]) {
  const counts = new Map<string | null, number>()
  for (const value of values) {
    const normalized = value ?? null
    counts.set(normalized, (counts.get(normalized) ?? 0) + 1)
  }
  return [...counts.entries()]
    .sort(([left], [right]) => {
      if (left === null && right === null) return 0
      if (left === null) return 1
      if (right === null) return -1
      return left.localeCompare(right)
    })
    .map(([value, count]): WorkspaceFacetBucket => ({ count, value }))
}

export function resolvedFacetBuckets<TItem, TReference>(
  items: readonly TItem[],
  value: (item: TItem) => string | null | undefined,
  reference: (item: TItem) => TReference | null | undefined,
  key: "instrument" | "lead" | "owner" | "project"
): WorkspaceFacetBucket[] {
  return facetBuckets(items.map(value)).map((bucket) => {
    const item = items.find(
      (candidate) => (value(candidate) ?? null) === bucket.value
    )
    return {
      ...bucket,
      [key]: item ? (reference(item) ?? null) : null,
    }
  })
}

export function toWorkspaceFacetPage(
  response: components["schemas"]["FacetResponse"],
  field: FacetField
): WorkspaceFacetPage {
  if (response.field !== field) {
    throw new Error("The facet response field does not match the request.")
  }
  return {
    field,
    items: response.items.map((item) => ({
      count: item.count,
      ...("instrument" in item ? { instrument: item.instrument } : {}),
      ...("owner" in item ? { owner: safeOwner(item.owner) } : {}),
      ...("lead" in item ? { lead: safeOwner(item.lead) } : {}),
      ...("project" in item ? { project: item.project } : {}),
      label: item.label,
      value: item.value,
    })),
    limit: response.limit,
    nextCursor: response.next_cursor ?? null,
  }
}

export function fixtureFacetPage(
  buckets: readonly WorkspaceFacetBucket[],
  input: {
    cursor?: string
    direction?: SortDirection
    facetQuery?: string
    limit: number
    sort?: FacetSort
  },
  field: FacetField
): WorkspaceFacetPage {
  const words = input.facetQuery?.toLowerCase().split(/\s+/).filter(Boolean)
  const ordered = orderFixtureFacetBuckets(buckets, input, field)
  const page = fixtureCursorPage(
    words?.length
      ? ordered.filter((bucket) => {
          if (bucket.value === null) return false
          const text = `${bucket.value} ${bucket.label ?? ""}`.toLowerCase()
          return words.every((word) => text.includes(word))
        })
      : ordered,
    input
  )
  return {
    field,
    items: page.items,
    limit: page.limit,
    nextCursor: page.nextCursor,
  }
}

function orderFixtureFacetBuckets(
  buckets: readonly WorkspaceFacetBucket[],
  input: { direction?: SortDirection; sort?: FacetSort },
  field: FacetField
) {
  const direction = input.direction === "desc" ? -1 : 1
  const sort = input.sort ?? "value"
  return buckets
    .map((bucket) => ({
      ...bucket,
      label: fixtureFacetLabel(bucket, field),
    }))
    .sort((left, right) => {
      if (left.value === null && right.value === null) return 0
      if (left.value === null) return 1
      if (right.value === null) return -1
      if (sort === "count" && left.count !== right.count) {
        return (left.count - right.count) * direction
      }
      if (sort === "label") {
        const labelOrder = (left.label ?? "")
          .toLocaleLowerCase()
          .localeCompare((right.label ?? "").toLocaleLowerCase())
        if (labelOrder !== 0) return labelOrder * direction
      }
      return (
        left.value.localeCompare(right.value) *
        (sort === "value" ? direction : 1)
      )
    })
}

function fixtureFacetLabel(bucket: WorkspaceFacetBucket, field: FacetField) {
  if (bucket.value === null) return null
  const person =
    field === "owner" ? bucket.owner : field === "lead" ? bucket.lead : null
  if (person) {
    const fullName = [person.first_name, person.last_name]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(" ")
    return fullName || person.username?.trim() || bucket.value
  }
  if (field === "project" && bucket.project) {
    return (
      bucket.project.title?.trim() ||
      bucket.project.project_id.trim() ||
      bucket.value
    )
  }
  if (field === "instrument" && bucket.instrument) {
    return (
      bucket.instrument.instrument_name.trim() ||
      bucket.instrument.instrument_id?.trim() ||
      bucket.value
    )
  }
  return bucket.value
}
