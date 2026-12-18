import { describe, expect, it } from "vitest"

import {
  datasetFacetQueryOptions,
  sampleFacetQueryOptions,
} from "./facets.queries"
import { identityScope } from "./query-keys"

describe("facet query context", () => {
  const scope = identityScope("hosted", "account-a")

  it("keeps every other active facet filter on sample project facets", () => {
    const { queryKey } = sampleFacetQueryOptions(scope, "project", {
      facets: {
        ownerId: { unset: false, values: ["owner-1"] },
        sampleType: { unset: true, values: ["film"] },
      },
    })
    expect(queryKey.at(-1)).toMatchObject({
      facets: {
        ownerId: { unset: false, values: ["owner-1"] },
        sampleType: { unset: true, values: ["film"] },
      },
    })
  })

  it("drops only the counted field's choice and ignores selection order", () => {
    const facets = (measurement: string[]) => ({
      facets: {
        measurement: { unset: false, values: measurement },
        sessionName: { unset: false, values: ["run-7", "run-2"] },
      },
    })
    const measured = datasetFacetQueryOptions(
      scope,
      "measurement",
      facets(["xrd"])
    ).queryKey
    expect(measured.at(-1)).toMatchObject({
      facets: { sessionName: { unset: false, values: ["run-2", "run-7"] } },
    })
    expect(JSON.stringify(measured)).not.toContain("xrd")
    expect(
      datasetFacetQueryOptions(scope, "session", facets(["xrd", "sem"]))
        .queryKey
    ).toEqual(
      datasetFacetQueryOptions(scope, "session", facets(["sem", "xrd"]))
        .queryKey
    )
  })
})
