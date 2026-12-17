// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { withViewTransition } from "./view-transitions"

describe("withViewTransition", () => {
  let skipTransition: ReturnType<typeof vi.fn>
  let reduced: boolean
  let scope: HTMLElement

  beforeEach(() => {
    reduced = false
    skipTransition = vi.fn()
    scope = document.createElement("div")
    vi.stubGlobal("matchMedia", () => ({ matches: reduced }))
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: vi.fn((callback: () => Promise<void>) => {
        const done = Promise.resolve().then(callback)
        return {
          ready: done,
          finished: done,
          skipTransition,
        }
      }),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    Reflect.deleteProperty(document, "startViewTransition")
  })

  it("waits for the committed promise after running the update", async () => {
    const order: string[] = []
    let release = () => {}
    const committed = () =>
      new Promise<void>((resolve) => {
        order.push("waiting")
        release = resolve
      })
    withViewTransition(scope, () => order.push("update"), { committed })
    await vi.waitFor(() => expect(order).toEqual(["update", "waiting"]))
    expect(scope.hasAttribute("data-view-transition")).toBe(true)
    release()
    await vi.waitFor(() =>
      expect(scope.hasAttribute("data-view-transition")).toBe(false)
    )
  })

  it("skips the transition when animate is false before the update", async () => {
    const update = vi.fn()
    withViewTransition(scope, update, { animate: () => false })
    await vi.waitFor(() => expect(update).toHaveBeenCalled())
    expect(skipTransition).toHaveBeenCalled()
  })

  it("skips the transition when animate turns false after the update", async () => {
    let fits = true
    withViewTransition(scope, () => (fits = false), { animate: () => fits })
    await vi.waitFor(() => expect(skipTransition).toHaveBeenCalledTimes(1))
  })

  it("runs the update plainly under reduced motion", () => {
    reduced = true
    const update = vi.fn()
    withViewTransition(scope, update)
    expect(update).toHaveBeenCalledTimes(1)
    expect(document.startViewTransition).not.toHaveBeenCalled()
  })
})
