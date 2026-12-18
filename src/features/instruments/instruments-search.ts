import { z } from "zod"

import { instrumentSortFieldSchema } from "@/data/crucible/preferences"
import {
  collectionCursorSchema,
  instrumentAffiliationSchema,
  sortDirectionSchema,
} from "@/data/crucible/collection-query"
import { dateOnlySchema } from "@/data/crucible/collection-filters"
import { selectedFacet } from "@/data/crucible/facet-filter-search"
import { instrumentStatuses } from "@/data/crucible/instrument-status"

export const instrumentStatusFilterSchema = z.enum([
  ...instrumentStatuses,
  "all",
])

export const instrumentSearchSchema = z.object({
  affiliation: instrumentAffiliationSchema.optional().catch(undefined),
  createdFrom: dateOnlySchema.optional().catch(undefined),
  createdTo: dateOnlySchema.optional().catch(undefined),
  cursor: collectionCursorSchema,
  direction: sortDirectionSchema.optional().catch(undefined),
  instrumentType: z.string().trim().min(1).max(255).optional().catch(undefined),
  location: z.string().trim().min(1).max(255).optional().catch(undefined),
  manufacturer: z.string().trim().min(1).max(255).optional().catch(undefined),
  instrumentTypeIsNull: selectedFacet,
  manufacturerIsNull: selectedFacet,
  ownerId: z.string().trim().min(1).max(255).optional().catch(undefined),
  sort: instrumentSortFieldSchema.optional().catch(undefined),
  status: instrumentStatusFilterSchema.optional().catch(undefined),
})
