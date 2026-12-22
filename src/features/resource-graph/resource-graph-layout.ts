import ELK from "elkjs/lib/elk-api.js"
import ELKWorker from "elkjs/lib/elk-worker.min.js?worker"
import type {
  ELK as ELKInstance,
  ElkExtendedEdge,
  ElkNode,
  ElkPort,
} from "elkjs/lib/elk-api.js"
import type { ReactFlowInstance } from "@xyflow/react"

import type { WorkspaceResourceGraph } from "@/data/crucible/workspace-source"
import { motionDuration } from "@/lib/motion"

import type {
  ResourceFlowEdge,
  ResourceFlowNode,
} from "./resource-graph-flow-model"
import type { GraphOrientation } from "./resource-graph-display"
import { groupAssociatedResources } from "./resource-graph-topology"
import type { ResourceGroup } from "./resource-graph-topology"
import { createLayoutQueue } from "./resource-graph-layout-queue"
import { graphLayoutTimeoutMs } from "@/lib/timing"

export type LayoutDirection = "DOWN" | "RIGHT"

export type LayoutPosition = {
  height: number
  /** How far into its layer the resource starts, along the lineage. */
  leading?: number
  width: number
  x: number
  y: number
}

let elk: ELKInstance | undefined

/** Drops the engine, or only `failed` when given, so a newer engine survives. */
function resetResourceGraphLayoutEngine(failed?: ELKInstance) {
  if (!elk || (failed && failed !== elk)) return
  try {
    elk.terminateWorker()
  } catch {
    // Worker could already be terminated.
  }
  elk = undefined
}

function resourceGraphLayoutEngine() {
  elk ??= new ELK({ workerFactory: () => new ELKWorker() })
  return elk
}

const layoutQueue = createLayoutQueue({
  engine: resourceGraphLayoutEngine,
  layout: (engine: ELKInstance, graph: ElkNode) => engine.layout(graph),
  onFailure: (engine: ELKInstance) => resetResourceGraphLayoutEngine(engine),
  timeoutMs: graphLayoutTimeoutMs,
})

export function warmResourceGraphLayoutEngine() {
  // Only when idle, so the warm-up never replaces a real layout.
  if (!layoutQueue.idle()) return
  layoutQueue
    .run({
      id: "warmup",
      layoutOptions: { "elk.algorithm": "layered" },
      children: [
        { id: "a", width: 1, height: 1 },
        { id: "b", width: 1, height: 1 },
      ],
      edges: [{ id: "e", sources: ["a"], targets: ["b"] }],
    })
    .catch(() => undefined)
}

export function resolveAssociationHandleIds(
  sourcePosition: LayoutPosition,
  targetPosition: LayoutPosition
): {
  sourceHandle:
    | "association-source-bottom"
    | "association-source-left"
    | "association-source-right"
    | "association-source-top"
  targetHandle:
    | "association-target-bottom"
    | "association-target-left"
    | "association-target-right"
    | "association-target-top"
} {
  const sourceCenterX = sourcePosition.x + sourcePosition.width / 2
  const sourceCenterY = sourcePosition.y + sourcePosition.height / 2
  const targetCenterX = targetPosition.x + targetPosition.width / 2
  const targetCenterY = targetPosition.y + targetPosition.height / 2
  const dx = targetCenterX - sourceCenterX
  const dy = targetCenterY - sourceCenterY
  const avgWidth = Math.max(
    (sourcePosition.width + targetPosition.width) / 2,
    1
  )
  const avgHeight = Math.max(
    (sourcePosition.height + targetPosition.height) / 2,
    1
  )
  if (
    Math.abs(dx) >= avgWidth ||
    Math.abs(dx) / avgWidth >= Math.abs(dy) / avgHeight
  ) {
    return dx >= 0
      ? {
          sourceHandle: "association-source-right",
          targetHandle: "association-target-left",
        }
      : {
          sourceHandle: "association-source-left",
          targetHandle: "association-target-right",
        }
  }
  return dy >= 0
    ? {
        sourceHandle: "association-source-bottom",
        targetHandle: "association-target-top",
      }
    : {
        sourceHandle: "association-source-top",
        targetHandle: "association-target-bottom",
      }
}

export async function layoutResourceGraph(
  graph: WorkspaceResourceGraph,
  element: HTMLElement,
  direction: LayoutDirection,
  previousPositions?: ReadonlyMap<string, LayoutPosition> | null
): Promise<Map<string, LayoutPosition>> {
  const nodeWidth = graphNumberToken(element, "--graph-node-width")
  const nodeHeight = graphNumberToken(element, "--graph-node-height")
  const rootWidth = graphNumberToken(element, "--graph-root-node-width")
  const rootHeight = graphNumberToken(element, "--graph-root-node-height")
  const layerGap = graphNumberToken(element, "--graph-layout-layer-gap")
  const nodeGap = graphNumberToken(element, "--graph-layout-node-gap")

  const datasetGap = graphNumberToken(element, "--graph-layout-dataset-gap")

  const blocks = groupAssociatedResources(graph).map((group) =>
    placeGroup(
      group,
      graph.edges,
      (id) =>
        id === graph.rootMfid
          ? { height: rootHeight, width: rootWidth }
          : { height: nodeHeight, width: nodeWidth },
      direction,
      nodeGap,
      datasetGap
    )
  )
  const blockOf = new Map(
    blocks.flatMap((block) =>
      [...block.members.keys()].map((id) => [id, block])
    )
  )
  const edges: ElkExtendedEdge[] = []
  const ports = new Map<string, Map<string, ElkPort>>()
  const port = (mfid: string, side: "in" | "out") => {
    const block = blockOf.get(mfid)!
    const member = block.members.get(mfid)!
    const id = `${mfid}:${side}`
    const list = ports.get(block.id) ?? new Map<string, ElkPort>()
    ports.set(block.id, list)
    list.set(
      id,
      direction === "DOWN"
        ? {
            id,
            layoutOptions: {
              "elk.port.side": side === "in" ? "NORTH" : "SOUTH",
            },
            x: member.x + member.width / 2,
            y: side === "in" ? 0 : block.height,
          }
        : {
            id,
            layoutOptions: { "elk.port.side": side === "in" ? "WEST" : "EAST" },
            x: side === "in" ? 0 : block.width,
            y: member.y + member.height / 2,
          }
    )
    return id
  }
  const joined = new Map(blocks.map((block) => [block.id, block.id]))
  const componentOf = (id: string): string => {
    const parent = joined.get(id)!
    return parent === id ? id : componentOf(parent)
  }
  // Associations between groups steer the layout only where no lineage does.
  for (const edge of [...graph.edges].sort(
    (a, b) =>
      Number(a.relationship === "associated") -
      Number(b.relationship === "associated")
  )) {
    const source = blockOf.get(edge.source)
    const target = blockOf.get(edge.target)
    if (!source || !target || source === target) continue
    const from = componentOf(source.id)
    const to = componentOf(target.id)
    if (edge.relationship === "associated" && from === to) continue
    joined.set(from, to)
    edges.push({
      id: edge.id,
      sources: [port(edge.source, "out")],
      targets: [port(edge.target, "in")],
    })
  }

  const layout = await layoutQueue.run({
    children: blocks.map((block) => {
      const previous = previousPositions?.get(block.id)
      const main = block.members.get(block.id)!
      const at = previous && {
        x: previous.x - main.x,
        y: previous.y - main.y,
      }
      return {
        height: block.height,
        id: block.id,
        layoutOptions: {
          "elk.portConstraints": "FIXED_POS",
          ...(at ? { "elk.position": `(${at.x}, ${at.y})` } : {}),
        },
        ports: [...(ports.get(block.id)?.values() ?? [])],
        width: block.width,
        ...at,
      }
    }),
    edges,
    id: "resource-graph",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": direction,
      "elk.edgeRouting": "ORTHOGONAL",
      "elk.layered.cycleBreaking.strategy": "GREEDY",
      "elk.layered.crossingMinimization.strategy": "LAYER_SWEEP",
      "elk.layered.crossingMinimization.semiInteractive":
        previousPositions && previousPositions.size > 0 ? "true" : "false",
      "elk.layered.nodePlacement.bk.fixedAlignment": "BALANCED",
      "elk.layered.nodePlacement.favorStraightEdges": "true",
      "elk.layered.nodePlacement.strategy": "BRANDES_KOEPF",
      "elk.layered.spacing.nodeNodeBetweenLayers": String(layerGap),
      "elk.spacing.nodeNode": String(nodeGap),
    },
  })

  const positions = new Map<string, LayoutPosition>()
  const start = (node: ElkNode) => (direction === "DOWN" ? node.y : node.x) ?? 0
  const size = (node: ElkNode) =>
    (direction === "DOWN" ? node.height : node.width) ?? 0
  let layerStart = 0
  let layerEnd = -Infinity
  for (const node of [...(layout.children ?? [])].sort(
    (a, b) => start(a) - start(b)
  )) {
    if (start(node) >= layerEnd) layerStart = start(node)
    layerEnd = Math.max(layerEnd, start(node) + size(node))
    for (const [mfid, member] of blockOf.get(node.id)?.members ?? []) {
      const x = (node.x ?? 0) + member.x
      const y = (node.y ?? 0) + member.y
      positions.set(mfid, {
        ...member,
        leading: (direction === "DOWN" ? y : x) - layerStart,
        x,
        y,
      })
    }
  }
  return positions
}

type Size = { height: number; width: number }

type Cell = { column: number; row: number }

/**
 * Grid cells for the resources beside a group's main one. One whose lineage
 * leaves the group gets a row to itself, and top to bottom also a clear column
 * towards its relatives, so no line passes behind an unrelated resource.
 */
export function besideCells(
  group: ResourceGroup,
  edges: WorkspaceResourceGraph["edges"],
  direction: LayoutDirection
): Map<string, Cell> {
  const members = new Set([group.main, ...group.beside])
  const leaving = new Set<string>()
  const arriving = new Set<string>()
  const parents = new Map<string, string>()
  for (const edge of edges) {
    if (edge.relationship === "associated") continue
    const inside = members.has(edge.source) && members.has(edge.target)
    if (inside) parents.set(edge.target, edge.source)
    else if (members.has(edge.source)) leaving.add(edge.source)
    else if (members.has(edge.target)) arriving.add(edge.target)
  }
  const depth = (id: string) => {
    let steps = 0
    for (let at = parents.get(id); at && steps < members.size; steps++)
      at = parents.get(at)
    return steps
  }
  const last = group.beside.filter((id) => leaving.has(id))
  const first = group.beside.filter(
    (id) => arriving.has(id) && !leaving.has(id)
  )
  const others = group.beside
    .filter((id) => !leaving.has(id) && !arriving.has(id))
    .sort((a, b) => depth(a) - depth(b))
  const columns = others.some((id) => parents.has(id))
    ? 1
    : Math.max(1, Math.round(Math.sqrt(others.length / 3)))
  const rows = Math.ceil(others.length / columns)
  const down = direction === "DOWN"
  const cells = new Map<string, Cell>()
  first.forEach((id, index) =>
    cells.set(id, { column: down ? index : 0, row: index })
  )
  others.forEach((id, index) =>
    cells.set(id, {
      column: Math.floor(index / rows),
      row: first.length + (index % rows),
    })
  )
  last.forEach((id, index) =>
    cells.set(id, {
      column: down ? last.length - 1 - index : 0,
      row: first.length + rows + index,
    })
  )
  return cells
}

/**
 * Lays out one group: its main resource, with the others to its right, or
 * below and indented when the lineage runs left to right.
 */
function placeGroup(
  group: ResourceGroup,
  edges: WorkspaceResourceGraph["edges"],
  sizeOf: (mfid: string) => Size,
  direction: LayoutDirection,
  gap: number,
  besideGap: number
) {
  const down = direction === "DOWN"
  const main = sizeOf(group.main)
  const cells = [...besideCells(group, edges, direction)]
  const cell = {
    height: Math.max(0, ...cells.map(([id]) => sizeOf(id).height)),
    width: Math.max(0, ...cells.map(([id]) => sizeOf(id).width)),
  }
  const span = (count: number, size: number) =>
    count > 0 ? count * (size + gap) - gap : 0
  const grid = {
    height: span(
      Math.max(0, ...cells.map(([, { row }]) => row + 1)),
      cell.height
    ),
    width: span(
      Math.max(0, ...cells.map(([, { column }]) => column + 1)),
      cell.width
    ),
  }
  const height =
    cells.length === 0
      ? main.height
      : down
        ? Math.max(main.height, grid.height)
        : main.height + gap + grid.height
  const width =
    cells.length === 0
      ? main.width
      : down
        ? main.width + besideGap + grid.width
        : Math.max(main.width, besideGap + grid.width)
  const left = down ? main.width + besideGap : besideGap
  const top = down ? (height - grid.height) / 2 : main.height + gap
  const members = new Map<string, LayoutPosition>([
    [group.main, { ...main, x: 0, y: down ? (height - main.height) / 2 : 0 }],
  ])
  for (const [id, { column, row }] of cells) {
    members.set(id, {
      ...sizeOf(id),
      x: left + column * (cell.width + gap),
      y: top + row * (cell.height + gap),
    })
  }
  return { height, id: group.main, members, width }
}

/** Whether `lower` hangs indented below `upper`, as in a left-to-right group. */
export function hangsBelow(
  upper: LayoutPosition,
  lower: LayoutPosition,
  direction: LayoutDirection
) {
  return (
    direction === "RIGHT" &&
    lower.y >= upper.y + upper.height &&
    lower.x > upper.x &&
    lower.x < upper.x + upper.width / 2
  )
}

/**
 * Where a lineage edge bends, as a share of its length: in the gap before the
 * target's layer, clear of resources placed beside the source or target.
 */
export function lineageBendPosition(
  source: LayoutPosition,
  target: LayoutPosition,
  direction: LayoutDirection,
  layerGap: number
) {
  const down = direction === "DOWN"
  const from = down ? source.y + source.height : source.x + source.width
  const to = down ? target.y : target.x
  if (to <= from) return 0.5
  const bend = to - (target.leading ?? 0) - layerGap / 2
  return Math.min(0.9, Math.max(0.1, (bend - from) / (to - from)))
}

/**
 * Layers by lineage distance from the current resource (ancestors before,
 * descendants after, associated resources level with their neighbour), used
 * when ELK fails or times out.
 */
export function fallbackResourceGraphLayout(
  graph: WorkspaceResourceGraph,
  element: HTMLElement,
  direction: LayoutDirection
) {
  const nodeWidth = graphNumberToken(element, "--graph-node-width")
  const nodeHeight = graphNumberToken(element, "--graph-node-height")
  const rootWidth = graphNumberToken(element, "--graph-root-node-width")
  const rootHeight = graphNumberToken(element, "--graph-root-node-height")
  const layerGap = graphNumberToken(element, "--graph-layout-layer-gap")
  const nodeGap = graphNumberToken(element, "--graph-layout-node-gap")
  const horizontal = direction === "RIGHT"
  const layerStep = (horizontal ? nodeWidth : nodeHeight) + layerGap
  const crossStep = (horizontal ? nodeHeight : nodeWidth) + nodeGap

  const neighbours = new Map<string, { id: string; offset: number }[]>()
  const link = (from: string, id: string, offset: number) => {
    const list = neighbours.get(from)
    if (list) list.push({ id, offset })
    else neighbours.set(from, [{ id, offset }])
  }
  for (const edge of graph.edges) {
    const offset = edge.relationship === "parent" ? 1 : 0
    link(edge.source, edge.target, offset)
    link(edge.target, edge.source, -offset)
  }

  const layers = new Map([[graph.rootMfid, 0]])
  const queue = [graph.rootMfid]
  for (const from of queue) {
    const layer = layers.get(from) ?? 0
    for (const next of neighbours.get(from) ?? []) {
      if (layers.has(next.id)) continue
      layers.set(next.id, layer + next.offset)
      queue.push(next.id)
    }
  }

  const members = new Map<number, string[]>()
  for (const node of graph.nodes) {
    if (node.unique_id === graph.rootMfid) continue
    const layer = layers.get(node.unique_id) ?? 0
    const list = members.get(layer)
    if (list) list.push(node.unique_id)
    else members.set(layer, [node.unique_id])
  }

  const cross = new Map<string, number>([[graph.rootMfid, 0]])
  for (const [layer, ids] of members) {
    ids.forEach((id, index) => {
      cross.set(
        id,
        layer === 0
          ? (index % 2 === 0 ? 1 : -1) * Math.ceil((index + 1) / 2) * crossStep
          : (index - (ids.length - 1) / 2) * crossStep
      )
    })
  }

  return new Map(
    graph.nodes.map((node) => {
      const isRoot = node.unique_id === graph.rootMfid
      const main = (layers.get(node.unique_id) ?? 0) * layerStep
      const offset = cross.get(node.unique_id) ?? 0
      return [
        node.unique_id,
        {
          height: isRoot ? rootHeight : nodeHeight,
          width: isRoot ? rootWidth : nodeWidth,
          x: horizontal ? main : offset,
          y: horizontal ? offset : main,
        },
      ]
    })
  )
}

export function centerResourceGraph(
  flow: ReactFlowInstance<ResourceFlowNode, ResourceFlowEdge>,
  element: HTMLElement,
  rootMfid: string,
  positions: ReadonlyMap<string, LayoutPosition>,
  animate: boolean
) {
  const root = positions.get(rootMfid)
  if (!root) return
  const rootCenter = {
    x: root.x + root.width / 2,
    y: root.y + root.height / 2,
  }
  const allPositions = [...positions.values()]
  const minX = Math.min(...allPositions.map((position) => position.x))
  const maxX = Math.max(
    ...allPositions.map((position) => position.x + position.width)
  )
  const minY = Math.min(...allPositions.map((position) => position.y))
  const maxY = Math.max(
    ...allPositions.map((position) => position.y + position.height)
  )
  const boundsWidth = Math.max(maxX - minX, 1)
  const boundsHeight = Math.max(maxY - minY, 1)
  const padding = graphNumberToken(element, "--graph-fit-padding")
  const availableWidth = Math.max(element.clientWidth - padding * 2, 1)
  const availableHeight = Math.max(element.clientHeight - padding * 2, 1)
  const finalZoom = Math.max(
    Math.min(
      availableWidth / boundsWidth,
      availableHeight / boundsHeight,
      1,
      graphNumberToken(element, "--graph-max-zoom")
    ),
    graphNumberToken(element, "--graph-readable-zoom"),
    graphNumberToken(element, "--graph-min-zoom")
  )
  const centerX =
    boundsWidth * finalZoom <= availableWidth ? (minX + maxX) / 2 : rootCenter.x
  const centerY =
    boundsHeight * finalZoom <= availableHeight
      ? (minY + maxY) / 2
      : rootCenter.y
  void flow.setCenter(centerX, centerY, {
    ...(animate ? graphViewportOptions(element) : { duration: 0 }),
    zoom: finalZoom,
  })
}

export function alignLayoutToAnchor(
  positions: ReadonlyMap<string, LayoutPosition>,
  previousPositions: ReadonlyMap<string, LayoutPosition>,
  anchorMfid: string
) {
  const anchor = positions.get(anchorMfid)
  const previousAnchor = previousPositions.get(anchorMfid)
  if (!anchor || !previousAnchor) return new Map(positions)
  const offsetX =
    previousAnchor.x + previousAnchor.width / 2 - (anchor.x + anchor.width / 2)
  const offsetY =
    previousAnchor.y +
    previousAnchor.height / 2 -
    (anchor.y + anchor.height / 2)
  return new Map(
    [...positions].map(([nodeMfid, position]) => [
      nodeMfid,
      {
        ...position,
        x: position.x + offsetX,
        y: position.y + offsetY,
      },
    ])
  )
}

export function layoutAnimationStartPositions(
  previousPositions: ReadonlyMap<string, LayoutPosition>,
  nextPositions: ReadonlyMap<string, LayoutPosition>,
  anchorMfid: string
) {
  const anchor =
    previousPositions.get(anchorMfid) ?? previousPositions.values().next().value
  const origin = anchor
    ? {
        x: anchor.x + anchor.width / 2,
        y: anchor.y + anchor.height / 2,
      }
    : null
  return new Map(
    [...nextPositions].map(([nodeMfid, next]) => {
      const previous = previousPositions.get(nodeMfid)
      return [
        nodeMfid,
        {
          ...next,
          x: previous?.x ?? (origin ? origin.x - next.width / 2 : next.x),
          y: previous?.y ?? (origin ? origin.y - next.height / 2 : next.y),
        },
      ]
    })
  )
}

export function interpolateLayoutPositions(
  startPositions: ReadonlyMap<string, LayoutPosition>,
  nextPositions: ReadonlyMap<string, LayoutPosition>,
  progress: number
) {
  return new Map(
    [...nextPositions].map(([nodeMfid, next]) => {
      const start = startPositions.get(nodeMfid) ?? next
      return [
        nodeMfid,
        {
          ...next,
          x: start.x + (next.x - start.x) * progress,
          y: start.y + (next.y - start.y) * progress,
        },
      ]
    })
  )
}

export function fitAllViewportOptions(element: HTMLElement | null) {
  return {
    ...graphViewportOptions(element),
    maxZoom: 1,
    padding: "7%" as const,
  }
}

export function graphViewportOptions(element: HTMLElement | null) {
  return { duration: element ? motionDuration("--motion-deliberate") : 0 }
}

export function graphNumberToken(
  element: HTMLElement | null,
  name: string,
  fallback?: number
) {
  if (!element) {
    if (fallback !== undefined) return fallback
    throw new Error(`Missing graph token host: ${name}`)
  }
  const value = Number(getComputedStyle(element).getPropertyValue(name))
  if (!Number.isFinite(value)) throw new Error(`Invalid graph token: ${name}`)
  return value
}

export function resolveLayoutDirection(
  orientation: GraphOrientation
): LayoutDirection {
  if (orientation === "horizontal") return "RIGHT"
  return "DOWN"
}

export function resourceGraphLayoutSignature(graph: WorkspaceResourceGraph) {
  return [
    graph.rootMfid,
    ...graph.nodes.map((node) => node.unique_id),
    ...graph.edges.map(
      (edge) => `${edge.id}:${edge.source}:${edge.target}:${edge.relationship}`
    ),
  ].join("|")
}
