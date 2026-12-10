import { createContext, useContext } from "react"

import type { ViewerPresentation } from "@/lib/viewer-presentation"

const defaultPresentation: ViewerPresentation = {
  groupsHidden: false,
  groupsWidth: undefined,
  inspectorOpen: true,
  inspectorWidth: undefined,
  sidebarOpen: true,
  sidebarWidth: undefined,
  theme: "system",
  timeZone: undefined,
  windowClass: "expanded",
}

const ViewerPresentationContext =
  createContext<ViewerPresentation>(defaultPresentation)

export const ViewerPresentationProvider = ViewerPresentationContext.Provider

export function useViewerPresentation() {
  return useContext(ViewerPresentationContext)
}
