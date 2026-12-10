import { describe, expect, it } from "vitest"

import {
  groupsCookie,
  groupsWidthCookie,
  inspectorCookie,
  parseViewerPresentation,
  sidebarCookie,
  themeCookie,
} from "./viewer-presentation"
import { timeZoneCookie } from "./time-zone"
import { windowClassCookie } from "./window-class"

describe("parseViewerPresentation", () => {
  it("reads valid presentation cookies and falls back to defaults", () => {
    expect(
      parseViewerPresentation({
        [groupsCookie]: "hidden",
        [groupsWidthCookie]: "22.5",
        [inspectorCookie]: "collapsed",
        [sidebarCookie]: "collapsed",
        [themeCookie]: "dark",
        [timeZoneCookie]: "America/Los_Angeles",
        [windowClassCookie]: "medium",
      })
    ).toEqual({
      groupsHidden: true,
      groupsWidth: 22.5,
      inspectorOpen: false,
      sidebarOpen: false,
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
      sidebarOpen: true,
      theme: "system",
      timeZone: undefined,
      windowClass: "expanded",
    })
    expect(parseViewerPresentation({})).toEqual({
      groupsHidden: false,
      groupsWidth: undefined,
      inspectorOpen: true,
      sidebarOpen: true,
      theme: "system",
      timeZone: undefined,
      windowClass: "expanded",
    })
  })
})
