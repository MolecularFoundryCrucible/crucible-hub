import { z } from "zod"

import { projectSortFieldSchema } from "@/data/crucible/preferences"
import {
  createdRange,
  dateOnlySchema,
} from "@/data/crucible/collection-filters"
import { selectedFacet } from "@/data/crucible/facet-filter-search"
import {
  ownershipAffiliationSchema,
  collectionCursorSchema,
  sortDirectionSchema,
} from "@/data/crucible/collection-query"

export const projectRoleFilterSchema = z.enum([
  "owner",
  "admin",
  "editor",
  "contributor",
  "viewer",
])

export const projectSearchSchema = z.object({
  activeSince: dateOnlySchema.optional().catch(undefined),
  affiliation: ownershipAffiliationSchema.optional().catch(undefined),
  createdFrom: dateOnlySchema.optional().catch(undefined),
  createdTo: dateOnlySchema.optional().catch(undefined),
  cursor: collectionCursorSchema,
  direction: sortDirectionSchema.optional().catch(undefined),
  leadId: z.string().trim().min(1).max(255).optional().catch(undefined),
  leadIsNull: selectedFacet,
  role: projectRoleFilterSchema.optional().catch(undefined),
  roleIsNull: selectedFacet,
  sort: projectSortFieldSchema.optional().catch(undefined),
})

/**
 * Directory filters for the API. `affiliation=owner`, the older "Led by me"
 * link, reads as the owner role.
 */
export function projectDirectoryFilters(search: {
  activeSince?: string
  affiliation?: "owner"
  createdFrom?: string
  createdTo?: string
  leadId?: string
  leadIsNull?: true
  role?: z.infer<typeof projectRoleFilterSchema>
  roleIsNull?: true
}) {
  return {
    activeSince: search.activeSince,
    ...createdRange(search),
    leadId: search.leadIsNull ? undefined : search.leadId,
    leadIsNull: search.leadIsNull,
    role: search.roleIsNull
      ? undefined
      : (search.role ?? (search.affiliation === "owner" ? "owner" : undefined)),
    roleIsNull: search.roleIsNull,
  } as const
}
