import { z } from "zod"

import { resourceSortSchema, sortDirectionSchema } from "./collection-query"
import { datasetFacetFieldSchema, sampleFacetFieldSchema } from "./facets"
import { printerIdSchema } from "./print"

const themePreferenceSchema = z.enum(["system", "light", "dark"])
const recordKindPreferenceSchema = z.enum(["samples", "datasets"])
const homeRecentScopePreferenceSchema = z.enum(["all", "mine"])
const labelPrinterPreferenceSchema = printerIdSchema
const directorySortFields = ["name", "created", "updated", "activity"] as const
export const projectSortFieldSchema = z.enum([
  ...directorySortFields,
  "lead",
  "role",
])
export const instrumentSortFieldSchema = z.enum([
  ...directorySortFields,
  "location",
  "owner",
  "status",
])
const directorySortFieldSchema = z.enum(directorySortFields)
const dataSortPreferenceSchema = z
  .object({
    direction: sortDirectionSchema,
    sort: resourceSortSchema,
  })
  .strict()
const projectSortPreferenceSchema = z
  .object({
    direction: sortDirectionSchema,
    sort: projectSortFieldSchema,
  })
  .strict()
const instrumentSortPreferenceSchema = z
  .object({
    direction: sortDirectionSchema,
    sort: instrumentSortFieldSchema,
  })
  .strict()
const resourceSequencePreferenceSchema = z
  .object({
    direction: sortDirectionSchema,
    scope: z.enum([
      "all",
      "instrument",
      "off",
      "owner",
      "project",
      "project_subtype",
      "subtype",
    ]),
    sort: resourceSortSchema,
  })
  .strict()
const resourceSequencesPreferenceSchema = z.object({
  datasets: resourceSequencePreferenceSchema.optional().catch(undefined),
  samples: resourceSequencePreferenceSchema.optional().catch(undefined),
})
const resourceSequencesPatchSchema = z
  .object({
    datasets: resourceSequencePreferenceSchema.nullable().optional(),
    samples: resourceSequencePreferenceSchema.nullable().optional(),
  })
  .strict()
const tableLayoutColumnSchema = z
  .object({
    id: z.string().min(1).max(64),
    hidden: z.boolean().optional(),
    /** Whether the person set this width, rather than it giving way to another. */
    sized: z.boolean().optional(),
    width: z.number().finite().optional(),
  })
  .strict()
const tableLayoutPreferenceSchema = z
  .object({
    columns: z.array(tableLayoutColumnSchema).max(32),
    /** Rem by which the columns exceeded the pane, negative when they left room. */
    overflow: z.number().finite().optional(),
  })
  .strict()
const tablesPreferenceSchema = z.record(
  z.string(),
  tableLayoutPreferenceSchema.optional().catch(undefined)
)
const tablesPatchSchema = z.record(
  z.string(),
  tableLayoutPreferenceSchema.nullable()
)
const dataGroupByPreferenceSchema = z.object({
  samples: sampleFacetFieldSchema.optional().catch(undefined),
  datasets: datasetFacetFieldSchema.optional().catch(undefined),
})
const dataGroupByPatchSchema = z
  .object({
    samples: sampleFacetFieldSchema.nullable().optional(),
    datasets: datasetFacetFieldSchema.nullable().optional(),
  })
  .strict()
const defaultSortPreferenceSchema = z.object({
  data: dataSortPreferenceSchema.optional().catch(undefined),
  instruments: instrumentSortPreferenceSchema.optional().catch(undefined),
  projects: projectSortPreferenceSchema.optional().catch(undefined),
})
const defaultSortPatchSchema = z
  .object({
    data: dataSortPreferenceSchema.nullable().optional(),
    instruments: instrumentSortPreferenceSchema.nullable().optional(),
    projects: projectSortPreferenceSchema.nullable().optional(),
  })
  .strict()

export const accountPreferencesSchema = z.object({
  theme: themePreferenceSchema.optional().catch(undefined),
  default_record_kind: recordKindPreferenceSchema.optional().catch(undefined),
  record_recent_resources: z.boolean().optional().catch(undefined),
  hub: z
    .object({
      character_key_shortcuts: z.boolean().optional().catch(undefined),
      data_group_by: dataGroupByPreferenceSchema.optional().catch(undefined),
      default_sort: defaultSortPreferenceSchema.optional().catch(undefined),
      home_recent_scope: homeRecentScopePreferenceSchema
        .optional()
        .catch(undefined),
      include_public_data: z.boolean().optional().catch(undefined),
      label_printer: labelPrinterPreferenceSchema.optional().catch(undefined),
      resource_sequence: resourceSequencesPreferenceSchema
        .optional()
        .catch(undefined),
      tables: tablesPreferenceSchema.optional().catch(undefined),
    })
    .optional()
    .catch(undefined),
})

export const accountPreferencesPatchSchema = z
  .object({
    theme: themePreferenceSchema.nullable().optional(),
    default_record_kind: recordKindPreferenceSchema.nullable().optional(),
    record_recent_resources: z.boolean().nullable().optional(),
    hub: z
      .object({
        character_key_shortcuts: z.boolean().nullable().optional(),
        data_group_by: dataGroupByPatchSchema.nullable().optional(),
        default_sort: defaultSortPatchSchema.nullable().optional(),
        home_recent_scope: homeRecentScopePreferenceSchema
          .nullable()
          .optional(),
        include_public_data: z.boolean().nullable().optional(),
        label_printer: labelPrinterPreferenceSchema.nullable().optional(),
        resource_sequence: resourceSequencesPatchSchema.nullable().optional(),
        tables: tablesPatchSchema.nullable().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine(
    (patch) => Object.keys(patch).length > 0,
    "At least one preference change is required."
  )

export type TableLayoutPreference = z.infer<typeof tableLayoutPreferenceSchema>
export type ThemePreference = z.infer<typeof themePreferenceSchema>
export type DirectorySortField = z.infer<typeof directorySortFieldSchema>
export type ResourceSequencePreference = z.infer<
  typeof resourceSequencePreferenceSchema
>

export const defaultDirectoryOrdering = {
  direction: "asc",
  sort: "name",
} as const satisfies { direction: "asc" | "desc"; sort: DirectorySortField }
export type AccountPreferences = z.infer<typeof accountPreferencesSchema>
export type AccountPreferencesPatch = z.infer<
  typeof accountPreferencesPatchSchema
>

export type AccountPreferencesDocument = {
  etag: string
  preferences: AccountPreferences
  revision: number
  updatedAt: string | null
}

export type AccountPreferencesUpdate = {
  document: AccountPreferencesDocument
  state: "saved" | "changed"
}

type JsonObject = { [key: string]: unknown }

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function applyMergePatch(target: unknown, patch: unknown): unknown {
  if (!isJsonObject(patch)) return patch
  const result: JsonObject = isJsonObject(target) ? { ...target } : {}
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete result[key]
    else result[key] = applyMergePatch(result[key], value)
  }
  return result
}
