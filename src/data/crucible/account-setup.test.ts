import { describe, expect, it } from "vitest"

import { accountSetupDestination } from "./account-setup"

describe("accountSetupDestination", () => {
  it("keeps Hub destinations and rejects paths that leave the Hub", () => {
    expect(accountSetupDestination("/hub/data?tab=a#b")).toBe(
      "/hub/data?tab=a#b"
    )
    expect(accountSetupDestination("/hub/..//evil.com")).toBe("/hub/")
    expect(accountSetupDestination("/hub/../other")).toBe("/hub/")
  })
})
