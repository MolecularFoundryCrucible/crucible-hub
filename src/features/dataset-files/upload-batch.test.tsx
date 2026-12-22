import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { WorkspaceProvider } from "@/components/crucible/workspace-provider"
import { identityScope } from "@/data/crucible/query-keys"
import { HubApiClientError } from "@/data/crucible/result"

import {
  MAX_PARALLEL_FILES,
  uploadItemIssues,
  uploadReplaceTarget,
  useUploadBatch,
} from "./upload-batch"
import {
  getWorkspaceDatasetIngestionRequests,
  requestWorkspaceIngestion,
} from "@/data/crucible/resources.functions"
import type { WorkspaceDatasetFile } from "@/data/crucible/workspace-source"
import type { UploadItem } from "./upload-batch"
import { uploadDatasetFile } from "./upload-orchestrator"

vi.mock("./upload-orchestrator", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  uploadDatasetFile: vi.fn(),
}))
vi.mock("@/data/crucible/resources.functions", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getWorkspaceDatasetIngestionRequests: vi.fn(),
  requestWorkspaceIngestion: vi.fn(),
}))
vi.mock("./upload-leave-guard", () => ({
  useUploadLeaveGuard: () => ({
    onLeave: () => undefined,
    onStay: () => undefined,
    open: false,
  }),
}))

function stored(
  filename: string,
  overrides: Partial<WorkspaceDatasetFile> = {}
): [string, WorkspaceDatasetFile] {
  return [
    filename,
    {
      dataset_id: 1,
      dataset_mfid: "d",
      etag: '"etag-1"',
      filename,
      mfid: `file-${filename}`,
      sha256_hash: "",
      size: 1,
      storage_backend: "gcs",
      store_id: "foundry",
      ...overrides,
    },
  ]
}

function item(id: string, filename: string, size = 1): UploadItem {
  return {
    file: new File(["x".repeat(size)], filename),
    filename,
    id,
    ingestor: { kind: "none" },
    state: { status: "staged" },
  }
}

describe("upload item issues", () => {
  it("flags duplicates within the batch and in the dataset", () => {
    const items = [item("a", "a.h5"), item("b", "a.h5")]
    expect(
      uploadItemIssues(items[0]!, items, new Map([stored("a.h5")]))
    ).toEqual([
      "Another file in this list has the same name.",
      "A file with this name is already in the dataset.",
    ])
  })

  it("flags invalid names and accepts empty files", () => {
    const items = [item("a", "../a.h5", 0)]
    expect(uploadItemIssues(items[0]!, items, new Map())).toEqual([
      "File names must not contain dot path segments.",
    ])
  })

  it("clears the existing-name issue only for a confirmed replacement of that file", () => {
    const existing = new Map([stored("a.h5")])
    const staged = item("a", "a.h5")
    expect(uploadReplaceTarget(staged, existing)).toEqual({
      etag: '"etag-1"',
      fileMfid: "file-a.h5",
    })
    expect(
      uploadItemIssues(
        { ...staged, replace: { etag: '"etag-1"', fileMfid: "file-a.h5" } },
        [staged],
        existing
      )
    ).toEqual([])
    expect(
      uploadItemIssues(
        { ...staged, replace: { etag: '"etag-1"', fileMfid: "other" } },
        [staged],
        existing
      )
    ).toEqual(["A file with this name is already in the dataset."])
  })

  it("never offers to replace catalog-only files or files without an etag", () => {
    const staged = item("a", "a.h5")
    expect(
      uploadReplaceTarget(
        staged,
        new Map([stored("a.h5", { storage_backend: "globus", store_id: null })])
      )
    ).toBeUndefined()
    expect(
      uploadReplaceTarget(
        staged,
        new Map([stored("a.h5", { etag: undefined })])
      )
    ).toBeUndefined()
  })
})

describe("upload batch", () => {
  it("uploads at most three files at a time", async () => {
    let active = 0
    let peak = 0
    vi.mocked(uploadDatasetFile).mockImplementation(async ({ filename }) => {
      active += 1
      peak = Math.max(peak, active)
      await new Promise((resolve) => setTimeout(resolve, 5))
      active -= 1
      return {
        dataset_id: 1,
        dataset_mfid: "dataset-1",
        filename,
        mfid: `file-${filename}`,
        sha256_hash: "",
        size: 1,
        storage_backend: "gcs",
      }
    })
    const queryClient = new QueryClient()
    const { result } = renderHook(() => useUploadBatch(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>
          <WorkspaceProvider
            mode="fixture"
            scope={identityScope("crucible-fixture:populated", "account")}
          >
            {children}
          </WorkspaceProvider>
        </QueryClientProvider>
      ),
    })

    act(() =>
      result.current.add(
        Array.from({ length: 7 }, (_, index) => ({
          file: new File(["x"], `file-${index}.h5`),
          path: `file-${index}.h5`,
        }))
      )
    )
    let complete = false
    await act(async () => {
      complete = await result.current.start("dataset-1")
    })

    expect(complete).toBe(true)
    expect(peak).toBe(MAX_PARALLEL_FILES)
    expect(uploadDatasetFile).toHaveBeenCalledTimes(7)
    expect(
      result.current.items.every((entry) => entry.state.status === "done")
    ).toBe(true)
  })

  it("says uploads are not turned on when the API has them switched off", async () => {
    vi.mocked(uploadDatasetFile).mockRejectedValue(
      new HubApiClientError({
        conflictCode: "feature_disabled",
        correlationId: "c-1",
        kind: "unavailable",
        message: "This isn't turned on for this Crucible server.",
        retryable: false,
      })
    )
    const queryClient = new QueryClient()
    const { result } = renderHook(() => useUploadBatch(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>
          <WorkspaceProvider
            mode="fixture"
            scope={identityScope("crucible-fixture:populated", "account")}
          >
            {children}
          </WorkspaceProvider>
        </QueryClientProvider>
      ),
    })

    act(() =>
      result.current.add([{ file: new File(["x"], "a.h5"), path: "a.h5" }])
    )
    await act(async () => {
      await result.current.start("dataset-1")
    })

    expect(result.current.items[0]!.state).toEqual({
      message: "File uploads aren't turned on for this Crucible server.",
      status: "error",
    })
  })

  it("requests ingestion again when only the replaced content had a request", async () => {
    vi.mocked(uploadDatasetFile).mockResolvedValue(
      stored("a.h5", { mfid: "file-a" })[1]
    )
    vi.mocked(getWorkspaceDatasetIngestionRequests).mockResolvedValue({
      data: { items: [{ fileMfid: "file-a", id: 1 }], total: 1 },
      status: "ok",
    } as never)
    vi.mocked(requestWorkspaceIngestion)
      .mockRejectedValueOnce(new Error("Lost."))
      .mockResolvedValue({ data: {}, status: "ok" } as never)
    const queryClient = new QueryClient()
    const { result } = renderHook(() => useUploadBatch(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>
          <WorkspaceProvider
            mode="fixture"
            scope={identityScope("crucible-fixture:populated", "account")}
            uploadIngestionEnabled
          >
            {children}
          </WorkspaceProvider>
        </QueryClientProvider>
      ),
    })
    act(() =>
      result.current.add([{ file: new File(["x"], "a.h5"), path: "a.h5" }])
    )
    const id = result.current.items[0]!.id
    act(() =>
      result.current.confirmReplace(id, { etag: "v1", fileMfid: "file-a" })
    )
    await act(async () => {
      await result.current.start("dataset-1")
    })
    await act(() => result.current.retryIngestion("dataset-1", id))

    expect(requestWorkspaceIngestion).toHaveBeenCalledTimes(2)
    expect(result.current.items[0]!.state).toMatchObject({
      ingestion: "requested",
    })
  })
})
