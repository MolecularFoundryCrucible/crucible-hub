import { isValidTimeZone, timeZoneCookie } from "./time-zone"
import { isWindowClass, windowClassCookie } from "./window-class"
import type { WindowClass } from "./window-class"

export const themeCookie = "crucible_hub_theme"
export const sidebarCookie = "crucible_hub_sidebar"
export const sidebarWidthCookie = "crucible_hub_sidebar_width"
export const inspectorCookie = "crucible_hub_inspector"
export const inspectorWidthCookie = "crucible_hub_inspector_width"
export const groupsCookie = "crucible_hub_groups"
export const groupsWidthCookie = "crucible_hub_groups_width"

/** A pane's saved width in rem, or undefined for the default. */
export function parseRemWidth(value: string | undefined) {
  const rem = Number(value)
  return Number.isFinite(rem) && rem > 0 && rem <= 200 ? rem : undefined
}

export type ThemeChoice = "dark" | "light" | "system"

export type ViewerPresentation = {
  groupsHidden: boolean
  groupsWidth: number | undefined
  inspectorOpen: boolean
  inspectorWidth: number | undefined
  sidebarOpen: boolean
  sidebarWidth: number | undefined
  theme: ThemeChoice
  timeZone: string | undefined
  windowClass: WindowClass
}

export function parseViewerPresentation(
  cookies: Readonly<Record<string, string | undefined>>
): ViewerPresentation {
  const theme = cookies[themeCookie]
  const timeZone = cookies[timeZoneCookie]
  const windowClass = cookies[windowClassCookie]
  const groupsWidth = cookies[groupsWidthCookie]
  return {
    groupsHidden: cookies[groupsCookie] === "hidden",
    groupsWidth: parseRemWidth(groupsWidth),
    inspectorOpen: cookies[inspectorCookie] !== "collapsed",
    inspectorWidth: parseRemWidth(cookies[inspectorWidthCookie]),
    sidebarOpen: cookies[sidebarCookie] !== "collapsed",
    sidebarWidth: parseRemWidth(cookies[sidebarWidthCookie]),
    theme: theme === "dark" || theme === "light" ? theme : "system",
    timeZone: isValidTimeZone(timeZone) ? timeZone : undefined,
    windowClass: isWindowClass(windowClass) ? windowClass : "expanded",
  }
}

export function writePresentationCookie(name: string, value: string) {
  const secure = window.location.protocol === "https:" ? "; Secure" : ""
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/hub; Max-Age=31536000; SameSite=Lax${secure}`
}

export function decodeCookieValue(value: string) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export function readDocumentCookies() {
  return Object.fromEntries(
    document.cookie
      .split("; ")
      .filter(Boolean)
      .map((entry) => {
        const index = entry.indexOf("=")
        return index < 0
          ? [entry, ""]
          : [entry.slice(0, index), decodeCookieValue(entry.slice(index + 1))]
      })
  )
}
