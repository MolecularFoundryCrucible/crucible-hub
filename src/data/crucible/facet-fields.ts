import { z } from "zod"

import type { FacetField } from "./facets"

/** The values chosen for one filter, ORed together with the unset bucket. */
export type FacetChoice = { values: readonly string[]; unset: boolean }

type FacetFieldSpec = {
  /** The repeatable API filter. */
  api: string
  facet: FacetField
  label: string
  /** The API's `maxItems` for `api`. */
  max: number
  /** The `*_is_null` selector, where the API has one. */
  nullApi?: string
  /** The accepted values, where the API takes an enum. */
  options?: readonly string[]
}

export type FacetFieldTable = Record<string, FacetFieldSpec>

export type FacetChoices<TTable extends FacetFieldTable> = Partial<
  Record<keyof TTable & string, FacetChoice>
>

export const sampleFacetFields = {
  ownerId: {
    api: "owner_ref",
    facet: "owner",
    label: "Owner",
    max: 10,
    nullApi: "owner_is_null",
  },
  sampleType: {
    api: "sample_type",
    facet: "sample_type",
    label: "Sample type",
    max: 50,
    nullApi: "sample_type_is_null",
  },
} as const satisfies FacetFieldTable

export const datasetFacetFields = {
  dataFormat: {
    api: "data_format",
    facet: "data_format",
    label: "Data format",
    max: 50,
    nullApi: "data_format_is_null",
  },
  measurement: {
    api: "measurement",
    facet: "measurement",
    label: "Measurement",
    max: 50,
    nullApi: "measurement_is_null",
  },
  ownerId: {
    api: "owner_ref",
    facet: "owner",
    label: "Owner",
    max: 10,
    nullApi: "owner_is_null",
  },
  sessionName: {
    api: "session_name",
    facet: "session",
    label: "Session",
    max: 50,
    nullApi: "session_name_is_null",
  },
} as const satisfies FacetFieldTable

/** Data page fields: both tables, which share the owner filter. */
export const dataFacetFields = {
  ...sampleFacetFields,
  ...datasetFacetFields,
}

export const instrumentFacetFields = {
  instrumentType: {
    api: "instrument_type",
    facet: "instrument_type",
    label: "Instrument type",
    max: 50,
    nullApi: "instrument_type_is_null",
  },
  location: {
    api: "location",
    facet: "location",
    label: "Location",
    max: 50,
  },
  manufacturer: {
    api: "manufacturer",
    facet: "manufacturer",
    label: "Manufacturer",
    max: 50,
    nullApi: "manufacturer_is_null",
  },
  ownerId: { api: "owner_ref", facet: "owner", label: "Manager", max: 10 },
} as const satisfies FacetFieldTable

export const projectFacetFields = {
  leadId: {
    api: "lead_ref",
    facet: "lead",
    label: "Lead",
    max: 10,
    nullApi: "lead_is_null",
  },
  role: {
    api: "role",
    facet: "role",
    label: "Role",
    max: 5,
    nullApi: "role_is_null",
    options: ["viewer", "contributor", "editor", "admin", "owner"],
  },
} as const satisfies FacetFieldTable

export type SampleFacetChoices = FacetChoices<typeof sampleFacetFields>
export type DatasetFacetChoices = FacetChoices<typeof datasetFacetFields>
export type InstrumentFacetChoices = FacetChoices<typeof instrumentFacetFields>
export type ProjectFacetChoices = FacetChoices<typeof projectFacetFields>

const facetValueSchema = z.string().max(255)

/** Server-function input for a table's choices, capped at the API limits. */
export function facetChoicesSchema<TTable extends FacetFieldTable>(
  table: TTable
) {
  const shape = Object.fromEntries(
    Object.entries(table).map(([key, spec]) => [
      key,
      z
        .object({
          unset: spec.nullApi ? z.boolean() : z.literal(false),
          values: z
            .array(
              spec.options
                ? z.enum(spec.options as [string, ...string[]])
                : facetValueSchema
            )
            .max(spec.max),
        })
        .strict()
        .optional(),
    ])
  )
  return z.object(shape).strict() as unknown as z.ZodType<FacetChoices<TTable>>
}

function entries<TTable extends FacetFieldTable>(
  table: TTable
): [keyof TTable & string, FacetFieldSpec][] {
  return Object.entries(table)
}

/**
 * One stable form per selection: values deduplicated and sorted, capped at
 * the API limit, unset dropped where the API has no selector, and empty
 * choices left out, so equal selections share Query keys.
 */
export function normalizeFacetChoices<TTable extends FacetFieldTable>(
  table: TTable,
  choices: FacetChoices<TTable> = {}
): FacetChoices<TTable> {
  const normalized: FacetChoices<TTable> = {}
  for (const [key, spec] of entries(table).sort(([a], [b]) =>
    a.localeCompare(b)
  )) {
    const choice = choices[key]
    if (!choice) continue
    const values = [...new Set(choice.values)]
      .filter((value) => !spec.options || spec.options.includes(value))
      .sort()
      .slice(0, spec.max)
    const unset = Boolean(spec.nullApi && choice.unset)
    if (values.length > 0 || unset) normalized[key] = { unset, values }
  }
  return normalized
}

function withoutFacetChoice<
  TTable extends FacetFieldTable,
  TKey extends keyof TTable & string,
>(choices: FacetChoices<TTable>, key: TKey): FacetChoices<TTable> {
  const { [key]: _omitted, ...rest } = choices
  return rest as FacetChoices<TTable>
}

/** The choice that matches exactly a record's value, unset included. */
export function exactFacetChoice(value: string | null): FacetChoice {
  return value === null
    ? { unset: true, values: [] }
    : { unset: false, values: [value] }
}

/** Choices without the one a facet counts, so its other buckets keep counts. */
export function withoutFacetField<TTable extends FacetFieldTable>(
  table: TTable,
  choices: FacetChoices<TTable> = {},
  field: FacetField
): FacetChoices<TTable> {
  const key = entries(table).find(([, spec]) => spec.facet === field)?.[0]
  return key ? withoutFacetChoice(choices, key) : choices
}

/** Choices with a facet's own choice replaced, or cleared when undefined. */
export function withFacetField<TTable extends FacetFieldTable>(
  table: TTable,
  choices: FacetChoices<TTable> = {},
  field: FacetField,
  choice: FacetChoice | undefined
): FacetChoices<TTable> {
  const key = entries(table).find(([, spec]) => spec.facet === field)?.[0]
  if (!key) return choices
  const rest = withoutFacetChoice(choices, key)
  return choice ? { ...rest, [key]: choice } : rest
}

/** Repeatable filters and `*_is_null` selectors for an API request. */
export function facetApiQuery<TTable extends FacetFieldTable>(
  table: TTable,
  choices: FacetChoices<TTable> = {}
): Record<string, string[] | true> {
  const query: Record<string, string[] | true> = {}
  for (const [key, spec] of entries(table)) {
    const choice = normalizeFacetChoices(table, choices)[key]
    if (!choice) continue
    if (choice.values.length > 0) query[spec.api] = [...choice.values]
    if (choice.unset && spec.nullApi) query[spec.nullApi] = true
  }
  return query
}

/** Whether a record's value matches a choice, as the API filters it. */
export function matchesFacetChoice(
  choice: FacetChoice | undefined,
  value: string | null | undefined,
  { ignoreCase = false } = {}
) {
  if (!choice) return true
  if (value == null) return choice.unset
  const fold = (text: string) => (ignoreCase ? text.toLowerCase() : text)
  return choice.values.some((candidate) => fold(candidate) === fold(value))
}
