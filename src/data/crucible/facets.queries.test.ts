import { describe, expect, it } from "vitest"

import {
  datasetFacetQueryOptions,
  sampleFacetQueryOptions,
} from "./facets.queries"
import { identityScope } from "./query-keys"

describe("project facet context", () => {
  const scope = identityScope("hosted", "account-a")

  it("keeps every other active facet filter on sample project facets", () => {
    const { queryKey } = sampleFacetQueryOptions(scope, "project", {
      ownerId: "owner-1",
      sampleType: "film",
    })
    expect(JSON.stringify(queryKey)).toContain('"sampleType":"film"')
    expect(JSON.stringify(queryKey)).toContain('"ownerId":"owner-1"')
  })

  it("keeps every other active facet filter on dataset project facets", () => {
    const { queryKey } = datasetFacetQueryOptions(scope, "project", {
      ownerId: "owner-1",
      sessionName: "run-7",
    })
    expect(JSON.stringify(queryKey)).toContain('"sessionName":"run-7"')
    expect(JSON.stringify(queryKey)).toContain('"ownerId":"owner-1"')
  })
})
