import { describe, expect, it } from "vitest"

import { projectDirectoryFilters } from "./projects-search"

describe("project directory filters", () => {
  it("reads an older Led by me link as the owner role", () => {
    expect(projectDirectoryFilters({ affiliation: "owner" }).facets).toEqual({
      role: { unset: false, values: ["owner"] },
    })
  })
})
