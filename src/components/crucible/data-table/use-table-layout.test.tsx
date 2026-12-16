import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { WorkspaceProvider } from "@/components/crucible/workspace-provider"
import type { AccountPreferencesDocument } from "@/data/crucible/preferences"
import { updateAccountPreferences } from "@/data/crucible/preferences.functions"
import { accountPreferencesQueryOptions } from "@/data/crucible/preferences.queries"
import { identityScope } from "@/data/crucible/query-keys"

import type { DataTableColumnLayout } from "./columns"
import { useTableLayout } from "./use-table-layout"

vi.mock("@/data/crucible/preferences.functions", () => ({
  getAccountPreferences: vi.fn(),
  updateAccountPreferences: vi.fn(),
}))

const scope = identityScope("crucible-fixture:populated", "account")

const definition: DataTableColumnLayout[] = [
  { id: "name", header: "Name", kind: "name", primary: true },
  { id: "type", header: "Type", kind: "text", priority: 1 },
  { id: "project", header: "Project", kind: "text", priority: 2 },
]

function setup(preferences: AccountPreferencesDocument["preferences"]) {
  const client = new QueryClient()
  const key = accountPreferencesQueryOptions(scope).queryKey
  client.setQueryData(key, { preferences } as never)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <WorkspaceProvider mode="fixture" scope={scope}>
        {children}
      </WorkspaceProvider>
    </QueryClientProvider>
  )
  const view = renderHook(() => useTableLayout("datasets", definition), {
    wrapper,
  })
  return { client, key, ...view }
}

describe("useTableLayout", () => {
  beforeEach(() => {
    vi.mocked(updateAccountPreferences).mockReset()
    vi.mocked(updateAccountPreferences).mockImplementation(
      () => new Promise(() => {})
    )
  })

  it("resolves the saved column order", () => {
    const { result } = setup({
      hub: {
        tables: {
          datasets: {
            columns: [{ id: "project" }, { id: "name" }, { id: "type" }],
          },
        },
      },
    })
    expect(result.current.columns.map((column) => column.id)).toEqual([
      "project",
      "name",
      "type",
    ])
    expect(result.current.customized).toBe(true)
  })

  it("is not customized without a saved entry", () => {
    const { result } = setup({})
    expect(result.current.customized).toBe(false)
  })

  it("composes updates queued in the same tick", async () => {
    const { client, key, result } = setup({})
    const hide = (id: string) => (current: typeof result.current.columns) =>
      current.map((column) =>
        column.id === id ? { ...column, hidden: true } : column
      )
    await act(async () => {
      result.current.save(hide("type"))
      result.current.save(hide("project"))
    })
    const saved = client.getQueryData(key)?.preferences.hub?.tables?.datasets
    expect(saved?.columns).toEqual([
      { id: "name" },
      { id: "type", hidden: true },
      { id: "project", hidden: true },
    ])
  })

  it("restores the cached document when saving fails", async () => {
    vi.mocked(updateAccountPreferences).mockRejectedValue(new Error("down"))
    const { client, key, result } = setup({})
    await act(async () => {
      result.current.save((current) =>
        current.map((column) =>
          column.id === "type" ? { ...column, hidden: true } : column
        )
      )
    })
    await waitFor(() =>
      expect(client.getQueryData(key)).toEqual({ preferences: {} })
    )
  })

  it("clears the saved layout when the update returns null", async () => {
    const { result } = setup({})
    await act(async () => {
      result.current.save(() => null)
    })
    expect(
      vi.mocked(updateAccountPreferences).mock.calls[0]![0].data.patch
    ).toEqual({ hub: { tables: { datasets: null } } })
  })
})
