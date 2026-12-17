import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { WindowSplitter } from "./window-splitter"

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    disconnect() {}
  }
)

afterEach(cleanup)

describe("WindowSplitter", () => {
  it("calls onDragStart once per drag, on the first move past the threshold", () => {
    document.documentElement.style.fontSize = "16px"
    const pane = document.createElement("div")
    const target = document.createElement("div")
    const onDragStart = vi.fn()
    render(
      <WindowSplitter
        controls="pane"
        label="Resize"
        maxPx={() => 960}
        minRem={4}
        minToken="--spacing-column-min"
        name="test"
        onDragStart={onDragStart}
        onResize={vi.fn()}
        pane={() => pane}
        side="start"
        target={() => target}
        variable="--col-test"
      />
    )
    const separator = screen.getByRole("separator")
    separator.setPointerCapture = vi.fn()
    fireEvent.pointerDown(separator, { button: 0, clientX: 100, pointerId: 1 })
    fireEvent.pointerMove(separator, { clientX: 101, pointerId: 1 })
    expect(onDragStart).not.toHaveBeenCalled()
    for (const clientX of [110, 120, 130]) {
      fireEvent.pointerMove(separator, { clientX, pointerId: 1 })
    }
    expect(onDragStart).toHaveBeenCalledTimes(1)
  })
})
