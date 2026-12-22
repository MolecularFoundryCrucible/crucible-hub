import { renderHook } from "@testing-library/react"
import { expect, it } from "vitest"

import { useEditBaseline } from "./use-edit-baseline"

it("keeps the record from when editing began until editing ends", () => {
  const { rerender, result } = renderHook(
    ({ editing, record }) => useEditBaseline(record, editing),
    { initialProps: { editing: false, record: "first" } }
  )
  rerender({ editing: false, record: "second" })
  rerender({ editing: true, record: "second" })
  rerender({ editing: true, record: "refreshed" })
  expect(result.current).toBe("second")
  rerender({ editing: false, record: "refreshed" })
  expect(result.current).toBe("refreshed")
})
