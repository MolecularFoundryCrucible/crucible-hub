import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { CollectionGroupContext } from "@/components/crucible/collection-group-context"
import { ResourceCollectionTable } from "@/components/crucible/resource-collection-table"
import { WorkspaceProvider } from "@/components/crucible/workspace-provider"
import type { AccountPreferencesDocument } from "@/data/crucible/preferences"
import { accountPreferencesQueryOptions } from "@/data/crucible/preferences.queries"
import { identityScope } from "@/data/crucible/query-keys"
import type {
  WorkspaceDataset,
  WorkspaceSample,
} from "@/data/crucible/workspace-source"

vi.mock("@/data/crucible/preferences.functions", () => ({
  getAccountPreferences: vi.fn(),
  updateAccountPreferences: vi.fn(),
}))
vi.mock("@/components/crucible/resource-collection-name-cell", () => ({
  ResourceCollectionNameCell: ({ name }: { name: string }) => name,
}))
vi.mock("@/components/crucible/resource-full-page-link", () => ({
  ResourceFullPageLink: () => "open",
}))
vi.mock("@/components/crucible/resource-collection-cells", () => ({
  ResourceOwnerCell: () => "owner",
  ResourceProjectCell: () => "project",
}))
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    disconnect() {}
  }
)

const scope = identityScope("crucible-fixture:populated", "account")

const dataset = {
  creation_time: "2026-08-28T17:42:00Z",
  data_format: "HDF5",
  dataset_name: "Cycle scan",
  instrument: null,
  instrument_id: null,
  measurement: "XRD",
  modification_time: "2026-08-28T17:42:00Z",
  owner: null,
  project: null,
  project_id: "p1",
  public: false,
  session_name: "cycle-04",
  size: 284_917_312,
  timestamp: "2026-08-28T17:42:00Z",
  unique_id: "01J6Y8N4Q2R7M9K3T5V0W1X2Z1",
} as unknown as WorkspaceDataset

const sample = {
  creation_time: "2026-08-28T17:42:00Z",
  modification_time: "2026-08-28T17:42:00Z",
  owner: null,
  project_id: "p1",
  public: true,
  sample_name: "Oxide",
  sample_type: "powder",
  timestamp: "2026-08-28T17:42:00Z",
  unique_id: "01J6Y8N4Q2R7M9K3T5V0W1X2Z2",
} as unknown as WorkspaceSample

function renderTable(
  ui: ReactNode,
  preferences: AccountPreferencesDocument["preferences"] = {}
) {
  const client = new QueryClient()
  client.setQueryData(accountPreferencesQueryOptions(scope).queryKey, {
    preferences,
  } as never)
  return render(
    <QueryClientProvider client={client}>
      <WorkspaceProvider mode="fixture" scope={scope}>
        {ui}
      </WorkspaceProvider>
    </QueryClientProvider>
  )
}

const common = {
  direction: "desc",
  onSort: vi.fn(),
  showSubtypeColumn: true,
} as const

function openMenu() {
  fireEvent.click(screen.getByRole("button", { name: "Choose columns" }))
}

afterEach(cleanup)

describe("ResourceCollectionTable optional columns", () => {
  it("shows a saved optional Size column with formatted sizes", () => {
    renderTable(
      <ResourceCollectionTable {...common} items={[dataset]} kind="dataset" />,
      {
        hub: {
          tables: { datasets: { columns: [{ id: "size", hidden: false }] } },
        },
      }
    )
    expect(screen.getByRole("columnheader", { name: /^Size/ })).toBeTruthy()
    expect(screen.getByText("284.9 MB")).toBeTruthy()
  })

  it("hides the compact subtype whenever a customized table shows the Type column", () => {
    const compact = { ...common, items: [dataset], kind: "dataset" } as const
    const shown = renderTable(
      <ResourceCollectionTable {...compact} subtypeVisibility="compact" />,
      { hub: { tables: { datasets: { columns: [{ id: "type" }] } } } }
    )
    expect(shown.container.innerHTML).toContain("@container (width >= 0rem)")
    cleanup()
    const hidden = renderTable(
      <ResourceCollectionTable {...compact} subtypeVisibility="compact" />,
      {
        hub: {
          tables: { datasets: { columns: [{ id: "type", hidden: true }] } },
        },
      }
    )
    expect(hidden.container.innerHTML).not.toContain(
      "resource-collection-subtype-compact"
    )
  })

  it("offers only the optional columns that apply to samples", () => {
    renderTable(
      <ResourceCollectionTable {...common} items={[sample]} kind="sample" />
    )
    openMenu()
    for (const name of ["Timestamp", "Public", "MFID"]) {
      expect(screen.getByRole("checkbox", { name })).toBeTruthy()
    }
    expect(screen.queryByRole("checkbox", { name: "Size" })).toBeNull()
  })

  it("leaves page-omitted columns out of the menu", () => {
    renderTable(
      <ResourceCollectionTable
        {...common}
        items={[dataset]}
        kind="dataset"
        omitInstrumentColumn
        showProjectColumn={false}
      />
    )
    openMenu()
    expect(screen.queryByRole("checkbox", { name: "Project" })).toBeNull()
    expect(screen.queryByRole("checkbox", { name: "Instrument" })).toBeNull()
    expect(screen.getByRole("checkbox", { name: "Data format" })).toBeTruthy()
  })

  it.each([
    ["instrument", "Instrument"],
    ["data_format", "Data format"],
    ["session", "Session"],
  ] as const)("leaves the %s column out when grouped by it", (field, name) => {
    renderTable(
      <CollectionGroupContext.Provider value={field}>
        <ResourceCollectionTable {...common} items={[dataset]} kind="dataset" />
      </CollectionGroupContext.Provider>
    )
    openMenu()
    expect(screen.queryByRole("checkbox", { name })).toBeNull()
    expect(screen.queryByRole("columnheader", { name })).toBeNull()
  })
})
