import { act, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { ThemeProvider } from "@/components/theme-provider"

import { AccountThemeSync, useThemePreference } from "./theme-preference"

vi.mock("@tanstack/react-router", () => ({ ScriptOnce: () => null }))

vi.mock("./use-account-preferences", () => ({
  useAccountPreferences: () => ({
    preferences: { theme: "light" },
    update: vi.fn(),
  }),
}))

function Choice() {
  const { setTheme, theme } = useThemePreference()
  return (
    <button onClick={() => setTheme("dark")} type="button">
      {theme}
    </button>
  )
}

describe("AccountThemeSync", () => {
  it("keeps a theme chosen before the saved preference catches up", () => {
    render(
      <ThemeProvider initialTheme="light">
        <AccountThemeSync />
        <Choice />
      </ThemeProvider>
    )
    act(() => screen.getByRole("button").click())
    expect(screen.getByRole("button").textContent).toBe("dark")
  })
})
