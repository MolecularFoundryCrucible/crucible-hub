import { z } from "zod"

import { projectSortFieldSchema } from "@/data/crucible/preferences"
import {
  createdRange,
  dateOnlySchema,
} from "@/data/crucible/collection-filters"
import {
  facetChoicesFromSearch,
  facetSearchFields,
} from "@/data/crucible/facet-filter-search"
import {
  exactFacetChoice,
  projectFacetFields,
} from "@/data/crucible/facet-fields"
import {
  ownershipAffiliationSchema,
  collectionCursorSchema,
  sortDirectionSchema,
} from "@/data/crucible/collection-query"

export const projectSearchSchema = z.object({
  activeSince: dateOnlySchema.optional().catch(undefined),
  affiliation: ownershipAffiliationSchema.optional().catch(undefined),
  createdFrom: dateOnlySchema.optional().catch(undefined),
  createdTo: dateOnlySchema.optional().catch(undefined),
  cursor: collectionCursorSchema,
  direction: sortDirectionSchema.optional().catch(undefined),
  ...facetSearchFields(projectFacetFields),
  sort: projectSortFieldSchema.optional().catch(undefined),
})

/**
 * Directory filters for the API. `affiliation=owner`, the older "Led by me"
 * link, reads as the owner role.
 */
export function projectDirectoryFilters(
  search: Readonly<Record<string, unknown>> & {
    activeSince?: string
    affiliation?: "owner"
    createdFrom?: string
    createdTo?: string
  }
) {
  const facets = facetChoicesFromSearch(projectFacetFields, search)
  return {
    activeSince: search.activeSince,
    ...createdRange(search),
    facets:
      !facets.role && search.affiliation === "owner"
        ? { ...facets, role: exactFacetChoice("owner") }
        : facets,
  }
}
