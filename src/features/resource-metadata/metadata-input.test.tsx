import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { identityScope } from "@/data/crucible/query-keys"
import {
  getWorkspaceResourceMetadata,
  updateWorkspaceResourceMetadata,
} from "@/data/crucible/resources.functions"
import type { WorkspaceResourceDetail } from "@/data/crucible/workspace-source"

import { draftFromMetadata, metadataFieldValue } from "./metadata-input"
import { ScientificMetadataForm } from "./scientific-metadata-form"

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useBlocker: () => ({ status: "idle" }),
}))

vi.mock("@/data/crucible/resources.functions", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getWorkspaceResourceMetadata: vi.fn(),
  updateWorkspaceResourceMetadata: vi.fn(),
}))

afterEach(cleanup)

const scope = identityScope("crucible-fixture:populated", "account")

function sample(
  scientificMetadata: Record<string, unknown>
): Extract<WorkspaceResourceDetail, { kind: "sample" }> {
  return {
    capabilities: null,
    creation_time: null,
    description: null,
    kind: "sample",
    links: [],
    modification_time: null,
    name: "Metadata sample",
    owner: null,
    project: null,
    project_id: null,
    public: false,
    sample_type: null,
    scientific_metadata: scientificMetadata as never,
    timestamp: null,
    unique_id: "sample-mfid",
  }
}

function renderForm(
  resource: ReturnType<typeof sample>,
  { inexact = false } = {}
) {
  vi.mocked(getWorkspaceResourceMetadata).mockResolvedValue(
    stored(resource.scientific_metadata!, '"v1"', inexact)
  )
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <ScientificMetadataForm
        fallback={null}
        mode="fixture"
        onCancel={() => {}}
        onSaved={() => {}}
        resource={resource}
        scope={scope}
      />
    </QueryClientProvider>
  )
}

function stored(
  metadata: Record<string, unknown>,
  etag: string,
  inexact = false
) {
  return {
    data: {
      etag,
      inexact,
      scientific_metadata: metadata,
      unique_id: "sample-mfid",
    },
    status: "ok",
  } as never
}

describe("metadata drafts", () => {
  it("opens flat metadata as fields and other metadata as JSON", () => {
    expect(draftFromMetadata({ pressure: 2, phase: "solid" }).mode).toBe(
      "fields"
    )
    expect(draftFromMetadata({ scans: [1, 2] }).mode).toBe("json")
    expect(draftFromMetadata({ code: "007" }).mode).toBe("fields")
    expect(draftFromMetadata({ code: "42" }).mode).toBe("json")
    const many = Object.fromEntries(
      Array.from({ length: 31 }, (_, index) => [`field_${index}`, index])
    )
    expect(draftFromMetadata(many).mode).toBe("json")
  })

  it("keeps an integer too long for a number as text", () => {
    expect(metadataFieldValue("1734712345123456789")).toBe(
      "1734712345123456789"
    )
    expect(metadataFieldValue("1000000000000000000")).toBe(1e18)
  })
})

describe("scientific metadata editing", () => {
  it("saves the whole document with the revision it was opened at", async () => {
    vi.mocked(updateWorkspaceResourceMetadata).mockResolvedValue(
      stored({ phase: "solid", pressure: 3 }, '"v2"')
    )
    renderForm(sample({ phase: "solid", pressure: 2 }))

    fireEvent.change(await screen.findByLabelText("Field 2 value"), {
      target: { value: "3" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Save" }))

    await waitFor(() =>
      expect(updateWorkspaceResourceMetadata).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            update: {
              etag: '"v1"',
              kind: "replace",
              metadata: { phase: "solid", pressure: 3 },
            },
          }),
        })
      )
    )
  })

  it("keeps the draft and saves against the new revision after a conflict", async () => {
    vi.mocked(updateWorkspaceResourceMetadata).mockReset()
    vi.mocked(updateWorkspaceResourceMetadata).mockResolvedValue({
      error: {
        conflictCode: "etag_mismatch",
        correlationId: "test",
        kind: "conflict",
        message: "Changed.",
        retryable: false,
      },
      status: "error",
    } as never)
    renderForm(sample({ phase: "solid", pressure: 2 }))
    fireEvent.change(await screen.findByLabelText("Field 2 value"), {
      target: { value: "3" },
    })
    vi.mocked(getWorkspaceResourceMetadata).mockResolvedValue(
      stored({ gas: "argon", phase: "solid", pressure: 2 }, '"v2"')
    )
    fireEvent.click(screen.getByRole("button", { name: "Save" }))

    expect(
      await screen.findByText(/changed since you started editing/)
    ).toBeTruthy()
    expect(screen.getByLabelText<HTMLInputElement>("Field 2 value").value).toBe(
      "3"
    )
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() =>
      expect(updateWorkspaceResourceMetadata).toHaveBeenLastCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            update: expect.objectContaining({ etag: '"v2"' }),
          }),
        })
      )
    )
  })

  it("asks whether an uploaded file merges with or replaces the metadata", async () => {
    renderForm(sample({ phase: "solid", pressure: 2 }))
    await screen.findByRole("button", { name: "Save" })
    const file = new File(['{"pressure": 5, "gas": "argon"}'], "run.json", {
      type: "application/json",
    })

    fireEvent.change(
      document.querySelector<HTMLInputElement>('input[type="file"]')!,
      { target: { files: [file] } }
    )
    const dialog = await screen.findByRole("alertdialog", {
      name: "Use the uploaded metadata?",
    })
    fireEvent.click(within(dialog).getByRole("button", { name: "Merge" }))

    await waitFor(() =>
      expect(
        screen
          .getAllByRole("textbox")
          .map((input) => (input as HTMLInputElement).value)
      ).toEqual(["phase", "solid", "pressure", "5", "gas", "argon"])
    )
  })

  it("keeps the fields instead of clearing them when one is invalid", async () => {
    renderForm(sample({ phase: "solid" }))
    fireEvent.click(await screen.findByRole("button", { name: "Add field" }))
    fireEvent.change(screen.getByLabelText("Field 2 value"), {
      target: { value: "5" },
    })

    fireEvent.click(screen.getByText("JSON"))
    expect(await screen.findByText(/Then switch to JSON/)).toBeTruthy()

    fireEvent.change(
      document.querySelector<HTMLInputElement>('input[type="file"]')!,
      { target: { files: [new File(['{"gas": "argon"}'], "run.json")] } }
    )
    const dialog = await screen.findByRole("alertdialog")
    fireEvent.click(within(dialog).getByRole("button", { name: "Merge" }))
    expect(await screen.findByText(/before merging a file/)).toBeTruthy()
    expect(screen.getByLabelText<HTMLInputElement>("Field 1 value").value).toBe(
      "solid"
    )
  })

  it("does not open metadata whose integers would be rounded", async () => {
    renderForm(sample({ phase: "solid" }), { inexact: true })

    expect(await screen.findByText(/without rounding them/)).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull()
  })
})
