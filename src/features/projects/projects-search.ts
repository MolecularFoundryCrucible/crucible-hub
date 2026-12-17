import { z } from "zod"

import { projectSortFieldSchema } from "@/data/crucible/preferences"
import { dateOnlySchema } from "@/data/crucible/collection-filters"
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
  cursor: collectionCursorSchema,
  direction: sortDirectionSchema.optional().catch(undefined),
  leadId: z.string().trim().min(1).max(255).optional().catch(undefined),
  role: projectRoleFilterSchema.optional().catch(undefined),
  sort: projectSortFieldSchema.optional().catch(undefined),
})

/**
 * Directory filters for the API. `affiliation=owner`, the older "Led by me"
 * link, reads as the owner role.
 */
export function projectDirectoryFilters(search: {
  activeSince?: string
  affiliation?: "owner"
  leadId?: string
  role?: z.infer<typeof projectRoleFilterSchema>
}) {
  return {
    activeSince: search.activeSince,
    leadId: search.leadId,
    role: search.role ?? (search.affiliation === "owner" ? "owner" : undefined),
  } as const
}
