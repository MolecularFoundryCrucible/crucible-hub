import { z } from "zod"

import { instrumentSortFieldSchema } from "@/data/crucible/preferences"
import {
  collectionCursorSchema,
  instrumentAffiliationSchema,
  sortDirectionSchema,
} from "@/data/crucible/collection-query"
import { dateOnlySchema } from "@/data/crucible/collection-filters"
import { facetSearchFields } from "@/data/crucible/facet-filter-search"
import { instrumentFacetFields } from "@/data/crucible/facet-fields"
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
  ...facetSearchFields(instrumentFacetFields),
  sort: instrumentSortFieldSchema.optional().catch(undefined),
  status: instrumentStatusFilterSchema.optional().catch(undefined),
})
