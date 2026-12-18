import { describe, expect, it } from "vitest"

import { projectDirectoryFilters } from "./projects-search"

describe("project directory filters", () => {
  it("reads an older Led by me link as the owner role", () => {
    expect(projectDirectoryFilters({ affiliation: "owner" })).toEqual({
      activeSince: undefined,
      leadId: undefined,
      leadIsNull: undefined,
      role: "owner",
      roleIsNull: undefined,
    })
  })
})
