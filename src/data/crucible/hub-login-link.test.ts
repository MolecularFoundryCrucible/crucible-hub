import { describe, expect, it } from "vitest"

import { hubLoginHref } from "./hub-login-link"

describe("hubLoginHref", () => {
  it("stays relative without a sign-in address and starts on the configured one so the login cookie reaches the callback", () => {
    expect(hubLoginHref(null)).toBe("/hub/auth/login")
    expect(hubLoginHref("https://hub.example.test")).toBe(
      "https://hub.example.test/hub/auth/login"
    )
  })

  it("keeps the return path", () => {
    expect(hubLoginHref("https://hub.example.test", "/hub/data?a=1")).toBe(
      "https://hub.example.test/hub/auth/login?returnTo=%2Fhub%2Fdata%3Fa%3D1"
    )
  })
})
