import { describe, expect, it, vi } from "vitest"

import type {
  WorkspaceResourceGraph,
  WorkspaceResourceGraphEdge,
  WorkspaceResourceGraphNode,
} from "@/data/crucible/workspace-source"

import { resolveGraphNodeClickAction } from "./resource-graph-canvas"
import {
  besideCells,
  fallbackResourceGraphLayout,
  layoutResourceGraph,
  resolveAssociationHandleIds,
} from "./resource-graph-layout"

function createMockNode(
  uniqueId: string,
  kind: "dataset" | "sample" = "sample"
): WorkspaceResourceGraphNode {
  return {
    context: null,
    dataFormat: null,
    expansionAvailability: {
      ancestors: false,
      associations: false,
      descendants: false,
    },
    hasMoreRelationships: false,
    instrument: null,
    kind,
    name: uniqueId,
    project: null,
    traversalDepth: 0,
    unique_id: uniqueId,
  }
}

function createMockEdge(
  id: string,
  source: string,
  target: string,
  relationship: "associated" | "parent" = "parent"
): WorkspaceResourceGraphEdge {
  return {
    directed: relationship === "parent",
    id,
    relationship,
    relationshipType: null,
    source,
    target,
  }
}

function createMockGraph(
  rootMfid: string,
  nodes: readonly WorkspaceResourceGraphNode[],
  edges: readonly WorkspaceResourceGraphEdge[] = []
): WorkspaceResourceGraph {
  return {
    edgeLimit: 1_000,
    edges,
    hasMore: false,
    nodeLimit: 500,
    nodes,
    requestedDepth: 1,
    returnedDepth: 1,
    rootMfid,
    truncated: false,
    truncationReasons: [],
  }
}

function createMockElement(tokenValues: Record<string, string> = {}) {
  const defaultTokens: Record<string, string> = {
    "--graph-layout-layer-gap": "80",
    "--graph-layout-node-gap": "40",
    "--graph-node-height": "100",
    "--graph-node-width": "220",
    "--graph-root-node-height": "120",
    "--graph-root-node-width": "260",
  }
  const tokens = { ...defaultTokens, ...tokenValues }

  const element = document.createElement("div")
  vi.spyOn(window, "getComputedStyle").mockImplementation(
    () =>
      ({
        getPropertyValue: (prop: string) => tokens[prop] ?? "",
      }) as CSSStyleDeclaration
  )
  return element
}

describe("resource graph fallback layout", () => {
  it("places lineage in layers around the current resource", () => {
    const graph = createMockGraph(
      "root",
      ["parent", "root", "child", "child-two", "dataset"].map((id) =>
        createMockNode(id, id === "dataset" ? "dataset" : "sample")
      ),
      [
        createMockEdge("e1", "parent", "root"),
        createMockEdge("e2", "root", "child"),
        createMockEdge("e3", "root", "child-two"),
        createMockEdge("e4", "root", "dataset", "associated"),
      ]
    )

    const positions = fallbackResourceGraphLayout(
      graph,
      createMockElement(),
      "RIGHT"
    )

    expect(positions.get("root")).toEqual({
      height: 120,
      width: 260,
      x: 0,
      y: 0,
    })
    expect(positions.get("parent")).toMatchObject({ x: -300, y: 0 })
    expect(positions.get("child")).toMatchObject({ x: 300, y: -70 })
    expect(positions.get("child-two")).toMatchObject({ x: 300, y: 70 })
    expect(positions.get("dataset")).toMatchObject({ x: 0, y: 140 })
  })

  it("keeps resources it cannot reach beside the current one", () => {
    const graph = createMockGraph("root", [
      createMockNode("root"),
      createMockNode("loose"),
    ])

    const positions = fallbackResourceGraphLayout(
      graph,
      createMockElement(),
      "DOWN"
    )

    expect(positions.get("loose")).toMatchObject({ x: 260, y: 0 })
  })
})

describe("besideCells", () => {
  const edges = [
    createMockEdge("e1", "sample", "d1", "associated"),
    createMockEdge("e2", "d1", "d1-child"),
    createMockEdge("e3", "d2", "d2-child"),
    createMockEdge("e4", "d3-parent", "d3"),
  ]
  const group = { beside: ["d1", "d2", "d3", "d4"], main: "sample" }

  it("leaves a clear path to the relatives of each dataset", () => {
    expect(Object.fromEntries(besideCells(group, edges, "DOWN"))).toEqual({
      d3: { column: 0, row: 0 },
      d4: { column: 0, row: 1 },
      d1: { column: 1, row: 2 },
      d2: { column: 0, row: 3 },
    })
    expect(Object.fromEntries(besideCells(group, edges, "RIGHT"))).toEqual({
      d3: { column: 0, row: 0 },
      d4: { column: 0, row: 1 },
      d1: { column: 0, row: 2 },
      d2: { column: 0, row: 3 },
    })
  })
})

describe("resource graph association handle routing", () => {
  it("routes horizontally separated nodes through facing left and right perimeter handles", () => {
    expect(
      resolveAssociationHandleIds(
        { height: 88, width: 236, x: 0, y: 0 },
        { height: 88, width: 236, x: 340, y: 20 }
      )
    ).toEqual({
      sourceHandle: "association-source-right",
      targetHandle: "association-target-left",
    })

    expect(
      resolveAssociationHandleIds(
        { height: 88, width: 236, x: 340, y: 20 },
        { height: 88, width: 236, x: 0, y: 0 }
      )
    ).toEqual({
      sourceHandle: "association-source-left",
      targetHandle: "association-target-right",
    })
  })
})

describe("resource graph layout engine resilience", () => {
  it("handles layout execution rejection gracefully on graphs with lineage and associations", async () => {
    const rootNode = createMockNode("root-sample")
    const childNode = createMockNode("child-sample")
    const associatedNode = createMockNode("assoc-sample")
    const lineageEdge = createMockEdge(
      "e1",
      "root-sample",
      "child-sample",
      "parent"
    )
    const assocEdge = createMockEdge(
      "e2",
      "root-sample",
      "assoc-sample",
      "associated"
    )
    const testGraph = createMockGraph(
      "root-sample",
      [rootNode, childNode, associatedNode],
      [lineageEdge, assocEdge]
    )
    const element = createMockElement()

    await expect(
      layoutResourceGraph(testGraph, element, "RIGHT")
    ).rejects.toThrow()
  })
})

describe("resolveGraphNodeClickAction", () => {
  it("opens the inspector immediately on desktop pointer clicks", () => {
    expect(
      resolveGraphNodeClickAction({
        inspectedMfid: null,
        nodeMfid: "sample-1",
        selectedMfid: null,
        twoTapMode: false,
      })
    ).toBe("inspect")
  })

  it("selects an unselected node on the first tap and inspects on the second tap", () => {
    expect(
      resolveGraphNodeClickAction({
        inspectedMfid: null,
        nodeMfid: "sample-1",
        selectedMfid: null,
        twoTapMode: true,
      })
    ).toBe("select")

    expect(
      resolveGraphNodeClickAction({
        inspectedMfid: null,
        nodeMfid: "sample-2",
        selectedMfid: "sample-1",
        twoTapMode: true,
      })
    ).toBe("select")

    expect(
      resolveGraphNodeClickAction({
        inspectedMfid: null,
        nodeMfid: "sample-1",
        selectedMfid: "sample-1",
        twoTapMode: true,
      })
    ).toBe("inspect")

    expect(
      resolveGraphNodeClickAction({
        inspectedMfid: "sample-1",
        nodeMfid: "sample-1",
        selectedMfid: null,
        twoTapMode: true,
      })
    ).toBe("inspect")
  })
})
