import { configure } from "@testing-library/react"

// The full suite runs many jsdom files in parallel; one second is too tight
// for debounced searches under that load.
configure({ asyncUtilTimeout: 3000 })

// jsdom logs "Not implemented" for these instead of providing them.
window.scrollTo = () => {}
window.open = () => null
window.matchMedia = (query) =>
  ({
    addEventListener: () => {},
    matches: false,
    media: query,
    removeEventListener: () => {},
  }) as unknown as MediaQueryList
