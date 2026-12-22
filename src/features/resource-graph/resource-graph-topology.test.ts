import { describe, expect, it } from "vitest"

import type { WorkspaceResourceGraph } from "@/data/crucible/workspace-source"

import {
  groupAssociatedResources,
  resourceLineage,
} from "./resource-graph-topology"

type Topology = Pick<WorkspaceResourceGraph, "edges" | "nodes" | "rootMfid">

/** `a>b` is lineage and `a-d` an association; ids starting with `d` are datasets. */
function topology(rootMfid: string, ...links: string[]): Topology {
  const ids = new Set(links.flatMap((link) => link.split(/[>-]/)))
  return {
    edges: links.map((id) => {
      const [source = "", target = ""] = id.split(/[>-]/)
      const lineage = id.includes(">")
      return {
        directed: lineage,
        id,
        relationship: lineage ? "parent" : "associated",
        relationshipType: null,
        source,
        target,
      }
    }),
    nodes: [...ids].map(
      (id) =>
        ({
          kind: id.startsWith("d") ? "dataset" : "sample",
          unique_id: id,
        }) as Topology["nodes"][number]
    ),
    rootMfid,
  }
}

describe("groupAssociatedResources", () => {
  it("places datasets beside the sample they belong to, the current one first", () => {
    expect(
      groupAssociatedResources(
        topology("s", "p>s", "s>c", "c-d1", "s-d1", "c-d2", "d2>d3")
      )
    ).toEqual([
      { main: "s", beside: ["d1"] },
      { main: "c", beside: ["d2"] },
      { main: "d3", beside: [] },
      { main: "p", beside: [] },
    ])
  })

  it("places samples without lineage beside the dataset they belong to", () => {
    expect(
      groupAssociatedResources(topology("d", "s1-d", "s2-d", "s2-d2"))
    ).toEqual([{ main: "d", beside: ["s1", "s2", "d2"] }])
  })
})

describe("resourceLineage", () => {
  it("follows ancestors and descendants, not their other branches", () => {
    const { edges, nodes } = resourceLineage(
      topology("b", "a>b", "a>x", "b>c", "c>d", "y>c", "b-d1", "c-d2"),
      "b"
    )
    expect([...nodes].sort()).toEqual(["a", "b", "c", "d", "d1"])
    expect([...edges].sort()).toEqual(["a>b", "b-d1", "b>c", "c>d"])
  })
})
