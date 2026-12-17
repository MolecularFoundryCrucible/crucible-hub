import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { renderToString } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

import { WorkspaceProvider } from "@/components/crucible/workspace-provider"
import { accountPreferencesQueryOptions } from "@/data/crucible/preferences.queries"
import { identityScope } from "@/data/crucible/query-keys"

import {
  CollectionTablePending,
  CollectionUpdateError,
  CollectionUpdateStatus,
} from "./collection-state"

vi.mock("@/data/crucible/preferences.functions", () => ({
  getAccountPreferences: vi.fn(),
  updateAccountPreferences: vi.fn(),
}))

vi.mock("@/lib/motion", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  motionDuration: () => 200,
}))

afterEach(cleanup)

describe("CollectionTablePending", () => {
  function renderPending(tables: object) {
    const scope = identityScope("crucible-fixture:populated", "account")
    const client = new QueryClient()
    client.setQueryData(accountPreferencesQueryOptions(scope).queryKey, {
      preferences: { hub: { tables } },
    } as never)
    return render(
      <QueryClientProvider client={client}>
        <WorkspaceProvider mode="fixture" scope={scope}>
          <CollectionTablePending label="datasets" />
        </WorkspaceProvider>
      </QueryClientProvider>
    )
  }

  it("renders fit rules for the default layout and a min-width for a customized one", () => {
    const fit = renderPending({}).container
    expect(fit.querySelector("style")?.textContent).toContain("@container")
    expect(fit.querySelector("style")?.textContent).not.toContain("min-width")
    cleanup()
    const custom = renderPending({
      datasets: { columns: [{ id: "name", width: 30 }] },
    }).container
    const css = custom.querySelector("style")?.textContent ?? ""
    expect(css).not.toContain("display: none")
    expect(css).toContain("min-width: calc(var(--col-name, 12.5rem)")
    expect(css).toContain("--col-name: min(30rem, max(12.5rem, 40cqi));")
    expect(custom.querySelector("table")?.hasAttribute("data-customized")).toBe(
      true
    )
  })
})

describe("CollectionUpdateError", () => {
  it("names a failed refresh and retries it", () => {
    const retry = vi.fn()

    render(<CollectionUpdateError label="Projects" preserved retry={retry} />)

    expect(screen.getByRole("alert").textContent).toContain(
      "Projects could not be refreshed"
    )
    fireEvent.click(screen.getByRole("button", { name: "Retry" }))
    expect(retry).toHaveBeenCalledOnce()
  })
})

describe("CollectionUpdateStatus", () => {
  it("renders an empty live region until hydration so markup matches", () => {
    const html = renderToString(
      <CollectionUpdateStatus label="datasets" updating />
    )
    expect(html).toContain('role="status"')
    expect(html).not.toContain("Updating")
  })

  it("announces only updates that outlast the indicator delay", () => {
    vi.useFakeTimers()
    try {
      const { rerender } = render(
        <CollectionUpdateStatus label="datasets" updating />
      )
      expect(screen.getByRole("status").textContent).toBe("")

      act(() => vi.advanceTimersByTime(200))
      expect(screen.getByRole("status").textContent).toBe("Updating datasets…")

      rerender(<CollectionUpdateStatus label="datasets" updating={false} />)
      expect(screen.getByRole("status").textContent).toBe("")
    } finally {
      vi.useRealTimers()
    }
  })
})
