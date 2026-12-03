import { describe, expect, it } from "vitest"

import { sortThumbnailsByName } from "./resources.queries"
import type { WorkspaceDatasetThumbnail } from "./workspace-source"

const thumbnail = (
  id: number,
  thumbnail_name: string
): WorkspaceDatasetThumbnail => ({
  id,
  mime_type: "image/jpeg",
  thumbnail_b64str: "",
  thumbnail_name,
})

describe("sortThumbnailsByName", () => {
  it("orders by name with numbers in natural order and keeps ties in creation order", () => {
    const sorted = sortThumbnailsByName([
      thumbnail(1, "run_TCD10 (TCD-CH2)"),
      thumbnail(2, "run_FID07"),
      thumbnail(3, "run_tcd9 (TCD-CH2)"),
      thumbnail(5, "same"),
      thumbnail(4, "same"),
    ])
    expect(sorted.map((t) => t.id)).toEqual([2, 3, 1, 4, 5])
  })
})
