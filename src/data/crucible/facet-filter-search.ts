import { z } from "zod"

import { normalizeFacetChoices } from "./facet-fields"
import type { FacetChoices, FacetFieldTable } from "./facet-fields"

export const selectedFacet = z
  .union([z.literal(true), z.literal("true")])
  .transform(() => true as const)
  .optional()
  .catch(undefined)

const facetSearchValue = z
  .union([z.string().max(255), z.array(z.string().max(255)).max(100)])
  .optional()
  .catch(undefined)

type FacetSearchShape<TKey extends string> = {
  [K in TKey]: typeof facetSearchValue
} & {
  [K in `${TKey}IsNull` | `${TKey}Set`]: typeof selectedFacet
}

/**
 * URL fields for a table: `field` holds one value or an array, and
 * `fieldIsNull` the unset bucket. `fieldSet` is read for older links, which
 * counted `field` only alongside it.
 */
export function facetSearchFields<TTable extends FacetFieldTable>(
  table: TTable
): FacetSearchShape<keyof TTable & string> {
  return Object.fromEntries(
    Object.keys(table).flatMap((key) => [
      [key, facetSearchValue],
      [`${key}IsNull`, selectedFacet],
      [`${key}Set`, selectedFacet],
    ])
  ) as FacetSearchShape<keyof TTable & string>
}

export function facetChoicesFromSearch<TTable extends FacetFieldTable>(
  table: TTable,
  search: Readonly<Record<string, unknown>>
): FacetChoices<TTable> {
  const choices: FacetChoices<TTable> = {}
  for (const key of Object.keys(table) as (keyof TTable & string)[]) {
    const raw = search[key]
    const values = Array.isArray(raw)
      ? raw.filter((value): value is string => typeof value === "string")
      : typeof raw === "string"
        ? [raw]
        : search[`${key}Set`] === true
          ? [""]
          : []
    choices[key] = { unset: search[`${key}IsNull`] === true, values }
  }
  return normalizeFacetChoices(table, choices)
}

/**
 * URL fields for choices: one value stays a plain string, several or an empty
 * value become an array, and the older `fieldSet` flag is cleared.
 */
export function facetSearchFromChoices<TTable extends FacetFieldTable>(
  table: TTable,
  choices: FacetChoices<TTable> = {}
): Record<string, string | string[] | true | undefined> {
  const normalized = normalizeFacetChoices(table, choices)
  const search: Record<string, string | string[] | true | undefined> = {}
  for (const key of Object.keys(table) as (keyof TTable & string)[]) {
    const values = normalized[key]?.values ?? []
    search[key] =
      values.length === 0
        ? undefined
        : values.length === 1 && values[0] !== ""
          ? values[0]
          : [...values]
    search[`${key}IsNull`] = normalized[key]?.unset || undefined
    search[`${key}Set`] = undefined
  }
  return search
}
