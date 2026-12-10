import { createContext, useContext } from "react"

import type {
  DatasetFacetField,
  SampleFacetField,
} from "@/data/crucible/facets"

/** The field of the group a collection table is showing, while one is chosen. */
export const CollectionGroupContext = createContext<
  DatasetFacetField | SampleFacetField | undefined
>(undefined)

export function useCollectionGroupField() {
  return useContext(CollectionGroupContext)
}
