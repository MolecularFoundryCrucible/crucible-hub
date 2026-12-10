import { describe, expect, it } from "vitest"

import {
  decodeCookieValue,
  groupsCookie,
  groupsWidthCookie,
  inspectorCookie,
  inspectorWidthCookie,
  parseViewerPresentation,
  sidebarCookie,
  themeCookie,
} from "./viewer-presentation"
import { timeZoneCookie } from "./time-zone"
import { windowClassCookie } from "./window-class"

describe("decodeCookieValue", () => {
  it("returns a malformed percent sequence unchanged", () => {
    expect(decodeCookieValue("a%20b")).toBe("a b")
    expect(decodeCookieValue("100%")).toBe("100%")
  })
})

describe("parseViewerPresentation", () => {
  it("reads valid presentation cookies and falls back to defaults", () => {
    expect(
      parseViewerPresentation({
        [groupsCookie]: "hidden",
        [groupsWidthCookie]: "22.5",
        [inspectorCookie]: "collapsed",
        [inspectorWidthCookie]: "30",
        [sidebarCookie]: "collapsed",
        [themeCookie]: "dark",
        [timeZoneCookie]: "America/Los_Angeles",
        [windowClassCookie]: "medium",
      })
    ).toEqual({
      groupsHidden: true,
      groupsWidth: 22.5,
      inspectorOpen: false,
      inspectorWidth: 30,
      sidebarOpen: false,
      sidebarWidth: undefined,
      theme: "dark",
      timeZone: "America/Los_Angeles",
      windowClass: "medium",
    })
    expect(
      parseViewerPresentation({
        [groupsCookie]: "sideways",
        [groupsWidthCookie]: "huge",
        [inspectorCookie]: "sideways",
        [sidebarCookie]: "sideways",
        [themeCookie]: "purple",
        [timeZoneCookie]: "Mars/Olympus",
        [windowClassCookie]: "tablet",
      })
    ).toEqual({
      groupsHidden: false,
      groupsWidth: undefined,
      inspectorOpen: true,
      inspectorWidth: undefined,
      sidebarOpen: true,
      sidebarWidth: undefined,
      theme: "system",
      timeZone: undefined,
      windowClass: "expanded",
    })
    expect(parseViewerPresentation({})).toEqual({
      groupsHidden: false,
      groupsWidth: undefined,
      inspectorOpen: true,
      inspectorWidth: undefined,
      sidebarOpen: true,
      sidebarWidth: undefined,
      theme: "system",
      timeZone: undefined,
      windowClass: "expanded",
    })
  })
})
