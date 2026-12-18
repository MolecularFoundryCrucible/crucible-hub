import { describe, expect, it } from "vitest"

import { datasetFacetFields } from "./facet-fields"
import {
  facetChoicesFromSearch,
  facetSearchFromChoices,
} from "./facet-filter-search"

describe("facet links", () => {
  it("reads older single-value links", () => {
    expect(
      facetChoicesFromSearch(datasetFacetFields, {
        dataFormatSet: true,
        measurement: "xrd",
        measurementSet: true,
        sessionNameIsNull: true,
      })
    ).toEqual({
      dataFormat: { unset: false, values: [""] },
      measurement: { unset: false, values: ["xrd"] },
      sessionName: { unset: true, values: [] },
    })
  })

  it("round-trips several values, one value, and an empty value", () => {
    const choices = {
      dataFormat: { unset: false, values: [""] },
      measurement: { unset: true, values: ["sem", "xrd"] },
      sessionName: { unset: false, values: ["run-7"] },
    }
    const search = facetSearchFromChoices(datasetFacetFields, choices)
    expect(search).toMatchObject({
      dataFormat: [""],
      measurement: ["sem", "xrd"],
      measurementIsNull: true,
      measurementSet: undefined,
      sessionName: "run-7",
    })
    expect(facetChoicesFromSearch(datasetFacetFields, search)).toEqual(choices)
  })
})
