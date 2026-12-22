import type { WorkspaceResourceGraph } from "@/data/crucible/workspace-source"

type Topology = Pick<WorkspaceResourceGraph, "edges" | "nodes" | "rootMfid">

export type ResourceGroup = {
  /** The resource the lineage runs through. */
  main: string
  /** Associated resources placed beside it. */
  beside: string[]
}

function link(map: Map<string, string[]>, from: string, to: string) {
  const list = map.get(from)
  if (list) list.push(to)
  else map.set(from, [to])
}

/**
 * Groups each dataset with one sample it is associated with, so the layout
 * can place it beside that sample instead of among its descendants. A sample
 * without lineage joins the group of a dataset it is associated with.
 */
export function groupAssociatedResources(graph: Topology): ResourceGroup[] {
  const kinds = new Map(graph.nodes.map((node) => [node.unique_id, node.kind]))
  const associated = new Map<string, string[]>()
  const inLineage = new Set<string>()
  for (const edge of graph.edges) {
    if (edge.relationship === "associated") {
      link(associated, edge.source, edge.target)
      link(associated, edge.target, edge.source)
    } else {
      inLineage.add(edge.source)
      inLineage.add(edge.target)
    }
  }
  const samplesOf = (mfid: string) =>
    (associated.get(mfid) ?? []).filter((id) => kinds.get(id) === "sample")

  const groups = new Map<string, ResourceGroup>()
  const groupFor = (main: string) => {
    const existing = groups.get(main)
    if (existing) return existing
    const group = { beside: [], main }
    groups.set(main, group)
    return group
  }
  const root = graph.rootMfid
  if (kinds.get(root) === "sample") groupFor(root)

  const datasets = graph.nodes
    .filter((node) => node.kind === "dataset")
    .map((node) => node.unique_id)
    .sort((a, b) => Number(b === root) - Number(a === root))
  for (const dataset of datasets) {
    const samples = samplesOf(dataset)
    const host =
      samples.find((id) => id === root) ??
      samples.find((id) => inLineage.has(id)) ??
      samples.find((id) => groups.has(id))
    const group = groupFor(host ?? dataset)
    if (host) {
      group.beside.push(dataset)
      groups.set(dataset, group)
    }
    for (const sample of samples) {
      if (groups.has(sample) || inLineage.has(sample)) continue
      group.beside.push(sample)
      groups.set(sample, group)
    }
  }
  for (const node of graph.nodes) groupFor(node.unique_id)
  return [...new Set(groups.values())]
}

/**
 * A resource with all its ancestors and descendants and the resources it is
 * associated with, and the relationships that connect them.
 */
export function resourceLineage(graph: Topology, mfid: string) {
  const nodes = new Set([mfid])
  const edges = new Set<string>()
  const walk = (from: "source" | "target", to: "source" | "target") => {
    const outgoing = new Map<string, { id: string; next: string }[]>()
    for (const edge of graph.edges) {
      if (edge.relationship === "associated") continue
      const list = outgoing.get(edge[from]) ?? []
      list.push({ id: edge.id, next: edge[to] })
      outgoing.set(edge[from], list)
    }
    const seen = new Set([mfid])
    for (const current of seen) {
      for (const { id, next } of outgoing.get(current) ?? []) {
        edges.add(id)
        nodes.add(next)
        seen.add(next)
      }
    }
  }
  walk("source", "target")
  walk("target", "source")
  for (const edge of graph.edges) {
    if (edge.relationship !== "associated") continue
    if (edge.source !== mfid && edge.target !== mfid) continue
    edges.add(edge.id)
    nodes.add(edge.source)
    nodes.add(edge.target)
  }
  return { edges, nodes }
}
