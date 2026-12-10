import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { FilterValuePicker } from "./collection-facet-filter"

afterEach(() => {
  cleanup()
})

describe("FilterValuePicker", () => {
  it("stops loading pages for a search with no matches and offers Load more", () => {
    const loadMore = vi.fn()
    render(
      <FilterValuePicker
        hasMore
        id="owner"
        label="Owner"
        loadMore={loadMore}
        onChange={() => {}}
        options={[{ label: "Ada", selection: { kind: "value", value: "ada" } }]}
        selection={{ kind: "all" }}
      />
    )

    const input = screen.getByRole("combobox", { name: "Owner" })
    fireEvent.click(input)
    fireEvent.change(input, { target: { value: "zzz" } })

    expect(loadMore).toHaveBeenCalledTimes(3)
    fireEvent.click(screen.getByRole("button", { name: "Load more" }))
    expect(loadMore).toHaveBeenCalledTimes(4)
  })
})
