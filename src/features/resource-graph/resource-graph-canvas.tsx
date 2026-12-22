import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import {
  Background,
  BackgroundVariant,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  useNodesState,
  useReactFlow,
} from "@xyflow/react"
import type { NodeMouseHandler, OnNodeDrag } from "@xyflow/react"
import "./resource-graph.css"
import "@xyflow/react/dist/style.css"

import { PendingIcon } from "@/components/crucible/pending-icon"
import { useTheme } from "@/components/theme-provider"
import type {
  WorkspaceDatasetThumbnail,
  WorkspaceResourceGraph,
} from "@/data/crucible/workspace-source"
import { useIsMobile } from "@/hooks/use-mobile"
import { motionEasing } from "@/lib/motion"

import {
  GraphFilterMenu,
  GraphViewToolbar,
  ResourceGraphLegend,
} from "./resource-graph-controls"
import { graphEdgeKind } from "./resource-graph-display"
import type { ResourceGraphDisplay } from "./resource-graph-display"
import {
  graphExpansionPending,
  graphExpansionState,
} from "./resource-graph-expansion"
import type {
  GraphExpansionMode,
  GraphExpansionState,
} from "./resource-graph-expansion"
import {
  clearEnteringFlowNodes,
  reconcileResourceFlowNodes,
  updateResourceFlowNodePositions,
  presentResourceFlowNodes,
} from "./resource-graph-flow-model"
import type {
  ResourceFlowEdge,
  ResourceFlowNode,
  ResourceFlowNodePresentation,
} from "./resource-graph-flow-model"
import {
  alignLayoutToAnchor,
  centerResourceGraph,
  fallbackResourceGraphLayout,
  fitAllViewportOptions,
  graphNumberToken,
  graphViewportOptions,
  interpolateLayoutPositions,
  layoutAnimationStartPositions,
  layoutResourceGraph,
  hangsBelow,
  lineageBendPosition,
  resolveAssociationHandleIds,
  resolveLayoutDirection,
  resourceGraphLayoutSignature,
} from "./resource-graph-layout"
import type { LayoutDirection, LayoutPosition } from "./resource-graph-layout"
import { LayoutSupersededError } from "./resource-graph-layout-queue"
import { graphHintMs } from "@/lib/timing"
import { nodeTypes } from "./resource-graph-node"
import { resourceLineage } from "./resource-graph-topology"
import { useGraphTouchGestures } from "./use-graph-touch-gestures"

export { warmResourceGraphLayoutEngine } from "./resource-graph-layout"

type EdgeMetrics = {
  cornerRadius: number
  layerGap: number
  markerSize: number
}

type ExpansionAnchor = {
  layoutSignature: string
  mode: GraphExpansionMode
  nodeMfid: string
  requestStarted: boolean
  restoreFocus: boolean
  retry: boolean
}

const GRAPH_VIEWPORT_CULLING_NODE_THRESHOLD = 100

const graphAriaLabels = {
  "node.a11yDescription.default":
    "Press Enter or Space to inspect this resource, or F to center it.",
  "node.a11yDescription.keyboardDisabled":
    "Press Enter or Space to inspect this resource, or F to center it.",
}

const reactFlowProOptions = { hideAttribution: true }

export function resolveGraphNodeClickAction({
  inspectedMfid,
  nodeMfid,
  selectedMfid,
  twoTapMode,
}: {
  inspectedMfid: string | null
  nodeMfid: string
  selectedMfid: string | null
  twoTapMode: boolean
}): "inspect" | "select" {
  if (!twoTapMode) return "inspect"
  return selectedMfid === nodeMfid || inspectedMfid === nodeMfid
    ? "inspect"
    : "select"
}

type ResourceGraphCanvasProps = {
  display: ResourceGraphDisplay
  expansionStates: ReadonlyMap<string, GraphExpansionState>
  expansionModesByNode: ReadonlyMap<string, readonly GraphExpansionMode[]>
  focusRequest?: { mfid: string; nonce: number } | null
  graph: WorkspaceResourceGraph
  hiddenCount?: number
  highlightedMfid?: string | null
  inspectedMfid?: string | null
  loading: boolean
  onExpand: (nodeMfid: string, mode: GraphExpansionMode) => void
  onDisplayChange: (changes: Partial<ResourceGraphDisplay>) => void
  onInspect: (mfid: string, trigger: HTMLElement) => void
  onReset?: () => void
  rootContext: string | null
  thumbnails: Readonly<Partial<Record<string, WorkspaceDatasetThumbnail>>>
}

export const ResourceGraphCanvas = memo(function ResourceGraphCanvasComponent(
  props: ResourceGraphCanvasProps
) {
  return (
    <ReactFlowProvider>
      <ResourceGraphFlow {...props} />
    </ReactFlowProvider>
  )
})

function ResourceGraphFlow({
  display,
  expansionStates,
  expansionModesByNode,
  focusRequest = null,
  graph,
  hiddenCount = 0,
  highlightedMfid = null,
  inspectedMfid = null,
  loading,
  onExpand,
  onDisplayChange,
  onInspect,
  onReset,
  rootContext,
  thumbnails,
}: ResourceGraphCanvasProps) {
  const surface = useRef<HTMLDivElement>(null)
  const { theme } = useTheme()
  const displayedPositions = useRef(new Map<string, LayoutPosition>())
  const visibleEdgeIds = useRef(new Set<string>())
  const pendingExpansionAnchor = useRef<ExpansionAnchor | null>(null)
  const lastHandledFocusNonce = useRef<number | null>(null)
  const layoutAnimationFrame = useRef<number | null>(null)
  const entryRevealFrame = useRef<number | null>(null)
  const layoutSignature = useMemo(
    () => resourceGraphLayoutSignature(graph),
    [graph]
  )
  const latestGraph = useRef(graph)
  useLayoutEffect(() => {
    latestGraph.current = graph
  }, [graph])
  const layoutUnfinished = useRef(false)
  const layoutDroppedByDrag = useRef(false)
  const layoutGeneration = useRef(0)
  const resetLayoutRequested = useRef(false)
  const previousLayoutDirection = useRef<LayoutDirection | null>(null)
  const flow = useReactFlow<ResourceFlowNode, ResourceFlowEdge>()
  const isMobile = useIsMobile()
  const lastTouchTime = useRef(0)
  const [hoveredNode, setHoveredNode] = useState<string | null>(null)
  const [selectedNode, setSelectedNode] = useState<string | null>(null)
  const [layoutDirection, setLayoutDirection] =
    useState<LayoutDirection | null>(null)
  const [zoomRange, setZoomRange] = useState({ max: 2.5, min: 0.35 })
  const [edgeMetrics, setEdgeMetrics] = useState<EdgeMetrics | null>(null)
  const [enteringEdgeIds, setEnteringEdgeIds] = useState<ReadonlySet<string>>(
    new Set()
  )
  const [layoutPending, setLayoutPending] = useState(true)
  const [layoutRevision, setLayoutRevision] = useState(0)
  const [layoutPositions, setLayoutPositions] = useState(
    new Map<string, LayoutPosition>()
  )
  const [flowReady, setFlowReady] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [fullscreenError, setFullscreenError] = useState(false)
  const [touchHintVisible, setTouchHintVisible] = useState(false)
  const [zoomHint, setZoomHint] = useState<string | null>(null)
  const zoomHintTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [keyboardNavigation, setKeyboardNavigation] = useState(false)
  const [flowNodes, setFlowNodes, handleNodesChange] =
    useNodesState<ResourceFlowNode>([])

  const validSelectedNode =
    selectedNode && graph.nodes.some((node) => node.unique_id === selectedNode)
      ? selectedNode
      : null
  const activeHighlightMfid =
    hoveredNode ?? validSelectedNode ?? highlightedMfid ?? null
  const highlight = useMemo(
    () =>
      activeHighlightMfid
        ? resourceLineage(graph, activeHighlightMfid)
        : undefined,
    [activeHighlightMfid, graph]
  )
  const activeLineage = highlight?.nodes

  const requestExpansion = useCallback(
    (nodeMfid: string, mode: GraphExpansionMode) => {
      const state = graphExpansionState(expansionStates, nodeMfid, mode)
      pendingExpansionAnchor.current = {
        layoutSignature,
        mode,
        nodeMfid,
        requestStarted: graphExpansionPending(state),
        restoreFocus: Boolean(
          surface.current?.contains(document.activeElement)
        ),
        retry: Boolean(state?.isError),
      }
      onExpand(nodeMfid, mode)
    },
    [expansionStates, layoutSignature, onExpand]
  )
  const latestRequestExpansion = useRef(requestExpansion)
  useLayoutEffect(() => {
    latestRequestExpansion.current = requestExpansion
  }, [requestExpansion])
  const stableRequestExpansion = useCallback(
    (nodeMfid: string, mode: GraphExpansionMode) =>
      latestRequestExpansion.current(nodeMfid, mode),
    []
  )
  const nodePresentation = useRef<ResourceFlowNodePresentation | null>(null)
  nodePresentation.current = layoutDirection
    ? {
        activeHighlightMfid,
        activeLineage,
        displayThumbnails: display.thumbnails,
        expansionModesByNode,
        expansionStates,
        inspectedMfid,
        layoutDirection,
        onExpand: stableRequestExpansion,
        rootContext,
        thumbnails,
      }
    : null

  useEffect(() => {
    const element = surface.current
    if (!element) return
    const updateDirection = () => {
      setLayoutDirection(resolveLayoutDirection(display.orientation))
      const nextEdgeMetrics = {
        cornerRadius: graphNumberToken(element, "--graph-edge-corner-radius"),
        layerGap: graphNumberToken(element, "--graph-layout-layer-gap"),
        markerSize: graphNumberToken(element, "--graph-arrow-size"),
      }
      setEdgeMetrics((current) =>
        current?.cornerRadius === nextEdgeMetrics.cornerRadius &&
        current.layerGap === nextEdgeMetrics.layerGap &&
        current.markerSize === nextEdgeMetrics.markerSize
          ? current
          : nextEdgeMetrics
      )
      const nextZoomRange = {
        max: graphNumberToken(element, "--graph-max-zoom"),
        min: graphNumberToken(element, "--graph-min-zoom"),
      }
      setZoomRange((current) =>
        current.max === nextZoomRange.max && current.min === nextZoomRange.min
          ? current
          : nextZoomRange
      )
    }
    updateDirection()
    const resizeObserver = new ResizeObserver(updateDirection)
    resizeObserver.observe(element)
    return () => resizeObserver.disconnect()
  }, [display.orientation])

  useEffect(() => {
    let wasFullscreen = false
    let frame: number | null = null
    const updateFullscreen = () => {
      const isFullscreen = document.fullscreenElement !== null
      if (isFullscreen === wasFullscreen) return
      wasFullscreen = isFullscreen
      setFullscreen(isFullscreen)
      setFullscreenError(false)
      setTouchHintVisible(false)
      if (frame !== null) cancelAnimationFrame(frame)
      // React Flow measures its new size after the first frame.
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          frame = null
          if (!surface.current) return
          centerResourceGraph(
            flow,
            surface.current,
            latestGraph.current.rootMfid,
            displayedPositions.current,
            false
          )
        })
      })
    }
    document.addEventListener("fullscreenchange", updateFullscreen)
    return () => {
      document.removeEventListener("fullscreenchange", updateFullscreen)
      if (frame !== null) cancelAnimationFrame(frame)
      if (document.fullscreenElement)
        void document.exitFullscreen().catch(() => undefined)
    }
  }, [flow])

  useGraphTouchGestures({
    displayedPositions,
    flow,
    lastTouchTime,
    onTouchHintChange: setTouchHintVisible,
    surface,
    zoomRange,
  })

  useEffect(() => {
    const element = surface.current
    if (!element || !flowReady || !layoutDirection) return
    const currentGraph = latestGraph.current
    const requestedAnchor = pendingExpansionAnchor.current
    const resetLayout = resetLayoutRequested.current
    resetLayoutRequested.current = false
    const directionChanged =
      previousLayoutDirection.current !== null &&
      previousLayoutDirection.current !== layoutDirection
    previousLayoutDirection.current = layoutDirection
    const generation = layoutGeneration.current + 1
    layoutGeneration.current = generation
    cancelAnimationFrameRef(layoutAnimationFrame)
    cancelAnimationFrameRef(entryRevealFrame)
    setHoveredNode(null)
    setFlowNodes((current) => clearEnteringFlowNodes(current))
    setEnteringEdgeIds(new Set())
    setLayoutPending(true)
    layoutUnfinished.current = true
    const previousPositions = displayedPositions.current
    const initialPositions =
      previousPositions.size > 0 && !resetLayout && !directionChanged
        ? previousPositions
        : null
    const applyLayout = (rawPositions: Map<string, LayoutPosition>) => {
      if (layoutGeneration.current !== generation) return
      const presentation = nodePresentation.current
      if (!presentation) return
      const expansionAnchor =
        requestedAnchor && requestedAnchor.layoutSignature !== layoutSignature
          ? requestedAnchor.nodeMfid
          : null
      const anchorMfid = expansionAnchor ?? currentGraph.rootMfid
      const nextPositions =
        previousPositions.size > 0 && !resetLayout && !directionChanged
          ? alignLayoutToAnchor(rawPositions, previousPositions, anchorMfid)
          : rawPositions
      const nextEdgeIds = new Set(currentGraph.edges.map((edge) => edge.id))
      const newNodeIds = new Set(
        currentGraph.nodes
          .map((node) => node.unique_id)
          .filter((nodeMfid) => !previousPositions.has(nodeMfid))
      )
      const newEdgeIds = new Set(
        [...nextEdgeIds].filter((edgeId) => !visibleEdgeIds.current.has(edgeId))
      )
      const duration = graphViewportOptions(element).duration
      const firstLayout = previousPositions.size === 0
      visibleEdgeIds.current = nextEdgeIds

      if (firstLayout || resetLayout || directionChanged || duration === 0) {
        displayedPositions.current = nextPositions
        setEnteringEdgeIds(new Set())
        setLayoutPositions(nextPositions)
        setFlowNodes((current) =>
          reconcileResourceFlowNodes(
            current,
            currentGraph,
            nextPositions,
            presentation,
            new Set()
          )
        )
        if (firstLayout || resetLayout || directionChanged) {
          centerResourceGraph(
            flow,
            element,
            currentGraph.rootMfid,
            nextPositions,
            !firstLayout
          )
        }
        layoutUnfinished.current = false
        setLayoutPending(false)
        return
      }

      const startPositions = layoutAnimationStartPositions(
        previousPositions,
        nextPositions,
        anchorMfid
      )
      displayedPositions.current = startPositions
      setEnteringEdgeIds(newEdgeIds)
      setLayoutPositions(nextPositions)
      setFlowNodes((current) =>
        reconcileResourceFlowNodes(
          current,
          currentGraph,
          startPositions,
          presentation,
          newNodeIds
        )
      )
      scheduleEntryReveal(
        entryRevealFrame,
        generation,
        layoutGeneration,
        () => {
          setFlowNodes((current) => clearEnteringFlowNodes(current))
          setEnteringEdgeIds(new Set())
        }
      )
      const startedAt = performance.now()
      const ease = motionEasing("--motion-ease-standard")
      const animate = (now: number) => {
        if (layoutGeneration.current !== generation) return
        const progress = Math.min((now - startedAt) / duration, 1)
        const positions = interpolateLayoutPositions(
          startPositions,
          nextPositions,
          ease(progress)
        )
        displayedPositions.current = positions
        setFlowNodes((current) =>
          updateResourceFlowNodePositions(current, positions)
        )
        if (progress < 1) {
          layoutAnimationFrame.current = requestAnimationFrame(animate)
          return
        }
        layoutAnimationFrame.current = null
        displayedPositions.current = nextPositions
        layoutUnfinished.current = false
        setLayoutPending(false)
      }
      layoutAnimationFrame.current = requestAnimationFrame(animate)
    }

    void layoutResourceGraph(
      currentGraph,
      element,
      layoutDirection,
      initialPositions
    ).then(applyLayout, (error: unknown) => {
      if (error instanceof LayoutSupersededError) return
      applyLayout(
        fallbackResourceGraphLayout(currentGraph, element, layoutDirection)
      )
    })
  }, [
    flow,
    flowReady,
    layoutDirection,
    layoutRevision,
    layoutSignature,
    setFlowNodes,
  ])

  useEffect(() => {
    const anchor = pendingExpansionAnchor.current
    if (!anchor) return
    const state = graphExpansionState(
      expansionStates,
      anchor.nodeMfid,
      anchor.mode
    )
    if (graphExpansionPending(state)) {
      anchor.requestStarted = true
      return
    }
    if (
      state?.isSuccess ||
      (state?.isError && (!anchor.retry || anchor.requestStarted))
    ) {
      pendingExpansionAnchor.current = null
      if (!state.isSuccess || !anchor.restoreFocus) return
      // The finished expansion button is removed, so focus its node instead.
      const frame = requestAnimationFrame(() => {
        const active = document.activeElement
        if (active && active !== document.body) return
        surface.current
          ?.querySelector<HTMLElement>(
            `.react-flow__node[data-id="${CSS.escape(anchor.nodeMfid)}"]`
          )
          ?.focus()
      })
      return () => cancelAnimationFrame(frame)
    }
  }, [expansionStates])

  useEffect(
    () => () => {
      layoutGeneration.current += 1
      cancelAnimationFrameRef(layoutAnimationFrame)
      cancelAnimationFrameRef(entryRevealFrame)
    },
    []
  )

  const resetLayout = useCallback(() => {
    pendingExpansionAnchor.current = null
    resetLayoutRequested.current = true
    setHoveredNode(null)
    setSelectedNode(null)
    onReset?.()
    setLayoutRevision((current) => current + 1)
  }, [onReset])

  const zoomIn = useCallback(
    () => void flow.zoomIn(graphViewportOptions(surface.current)),
    [flow]
  )
  const zoomOut = useCallback(
    () => void flow.zoomOut(graphViewportOptions(surface.current)),
    [flow]
  )
  const fitAll = useCallback(
    () => void flow.fitView(fitAllViewportOptions(surface.current)),
    [flow]
  )
  const centerCurrent = useCallback(() => {
    const element = surface.current
    if (element) {
      centerResourceGraph(flow, element, graph.rootMfid, layoutPositions, true)
    }
  }, [flow, graph.rootMfid, layoutPositions])

  const toggleFullscreen = useCallback(() => {
    // The whole page goes fullscreen, with the graph covering it, so previews,
    // menus and tooltips still render above the graph.
    const element = document.documentElement
    setFullscreenError(false)
    if (document.fullscreenElement) {
      if (typeof document.exitFullscreen !== "function") {
        setFullscreenError(true)
        return
      }
      void document.exitFullscreen().catch(() => setFullscreenError(true))
      return
    }
    if (typeof element.requestFullscreen !== "function") {
      setFullscreenError(true)
      return
    }
    void element.requestFullscreen().catch(() => setFullscreenError(true))
  }, [])

  useLayoutEffect(() => {
    if (!layoutDirection) return
    const presentation = nodePresentation.current
    if (!presentation) return
    setFlowNodes((current) =>
      presentResourceFlowNodes(current, graph, presentation)
    )
  }, [
    activeHighlightMfid,
    activeLineage,
    display.thumbnails,
    expansionModesByNode,
    expansionStates,
    graph,
    inspectedMfid,
    layoutDirection,
    rootContext,
    setFlowNodes,
    thumbnails,
  ])

  const setHoveredResource = useCallback((nodeMfid: string | null) => {
    setHoveredNode(nodeMfid)
  }, [])

  const persistNodePosition = useCallback((node: ResourceFlowNode) => {
    const previous = displayedPositions.current.get(node.id)
    if (!previous) return
    const next = new Map(displayedPositions.current)
    next.set(node.id, { ...previous, ...node.position })
    displayedPositions.current = next
    setLayoutPositions(next)
  }, [])

  const cancelLayoutForDrag = useCallback(() => {
    if (layoutUnfinished.current) layoutDroppedByDrag.current = true
    layoutUnfinished.current = false
    layoutGeneration.current += 1
    cancelAnimationFrameRef(layoutAnimationFrame)
    cancelAnimationFrameRef(entryRevealFrame)
    setFlowNodes((current) => clearEnteringFlowNodes(current))
    setEnteringEdgeIds(new Set())
    setLayoutPositions(new Map(displayedPositions.current))
    setLayoutPending(false)
  }, [setFlowNodes])

  const centerGraphNode = useCallback(
    (nodeMfid: string) => {
      const element = surface.current
      const position = displayedPositions.current.get(nodeMfid)
      if (!element || !position) return
      void flow.setCenter(
        position.x + position.width / 2,
        position.y + position.height / 2,
        {
          ...graphViewportOptions(element),
          zoom: flow.getZoom(),
        }
      )
    },
    [flow]
  )

  useEffect(() => {
    if (!focusRequest || !flowReady || layoutPending) return
    if (lastHandledFocusNonce.current === focusRequest.nonce) return
    lastHandledFocusNonce.current = focusRequest.nonce
    centerGraphNode(focusRequest.mfid)
  }, [centerGraphNode, flowReady, focusRequest, layoutPending])

  const showZoomHint = () => {
    const key = /Mac/.test(navigator.userAgent) ? "Command" : "Ctrl"
    setZoomHint(`Hold ${key} and scroll to zoom`)
    clearTimeout(zoomHintTimer.current)
    zoomHintTimer.current = setTimeout(() => setZoomHint(null), graphHintMs)
  }
  useEffect(() => () => clearTimeout(zoomHintTimer.current), [])

  const handleInit = useCallback(() => setFlowReady(true), [])
  const handleNodeClick = useCallback<NodeMouseHandler<ResourceFlowNode>>(
    (event, node) => {
      const recentTouch =
        lastTouchTime.current > 0 &&
        performance.now() - lastTouchTime.current < 1500
      const coarsePointer =
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(hover: none), (pointer: coarse)").matches
      const action = resolveGraphNodeClickAction({
        inspectedMfid,
        nodeMfid: node.id,
        selectedMfid: validSelectedNode,
        twoTapMode: isMobile || recentTouch || coarsePointer,
      })
      setSelectedNode(action === "select" ? node.id : null)
      if (action === "select") {
        return
      }
      if (event.currentTarget instanceof HTMLElement) {
        onInspect(node.id, event.currentTarget)
      }
    },
    [inspectedMfid, isMobile, onInspect, validSelectedNode]
  )
  const handleNodeDoubleClick = useCallback<NodeMouseHandler<ResourceFlowNode>>(
    (event, node) => {
      event.preventDefault()
      event.stopPropagation()
      centerGraphNode(node.id)
    },
    [centerGraphNode]
  )
  const handleGraphKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        !(event.target instanceof HTMLElement)
      ) {
        return
      }
      const key = event.key.toLocaleLowerCase()
      if (key !== "f" && event.key !== "Enter" && event.key !== " ") {
        return
      }
      const node = event.target.closest<HTMLElement>(
        ".react-flow__node-resource"
      )
      if (!node || event.target !== node) return
      const nodeMfid = node.dataset.id
      if (!nodeMfid) return
      event.preventDefault()
      if (key === "f") {
        centerGraphNode(nodeMfid)
        return
      }
      onInspect(nodeMfid, node)
    },
    [centerGraphNode, onInspect]
  )
  const handleNodeDragStop = useCallback<OnNodeDrag<ResourceFlowNode>>(
    (_event, node) => {
      persistNodePosition(node)
      if (!layoutDroppedByDrag.current) return
      layoutDroppedByDrag.current = false
      if (
        latestGraph.current.nodes.some(
          (graphNode) => !displayedPositions.current.has(graphNode.unique_id)
        )
      ) {
        setLayoutRevision((current) => current + 1)
      }
    },
    [persistNodePosition]
  )
  const handleNodeDragStart = useCallback<OnNodeDrag<ResourceFlowNode>>(
    () => cancelLayoutForDrag(),
    [cancelLayoutForDrag]
  )
  const handleNodeMouseEnter = useCallback<NodeMouseHandler<ResourceFlowNode>>(
    (_event, node) => {
      if (
        lastTouchTime.current > 0 &&
        performance.now() - lastTouchTime.current < 1500
      ) {
        return
      }
      setHoveredResource(node.id)
    },
    [setHoveredResource]
  )
  const handleNodeMouseLeave = useCallback<NodeMouseHandler<ResourceFlowNode>>(
    () => setHoveredResource(null),
    [setHoveredResource]
  )
  const handlePaneClick = useCallback(() => {
    setSelectedNode(null)
    setHoveredResource(null)
  }, [setHoveredResource])

  const flowEdges = useMemo<ResourceFlowEdge[]>(
    () =>
      graph.edges.flatMap((edge) => {
        const sourcePosition = layoutPositions.get(edge.source)
        const targetPosition = layoutPositions.get(edge.target)
        if (
          !edgeMetrics ||
          !layoutDirection ||
          !sourcePosition ||
          !targetPosition
        ) {
          return []
        }
        const highlighted = highlight?.edges.has(edge.id) ?? false
        const dimmed = highlight !== undefined && !highlighted
        const edgeColor = highlighted
          ? "var(--graph-highlight)"
          : "var(--graph-edge)"
        const isAssociated = edge.relationship === "associated"
        const kind = graphEdgeKind(edge)
        const reversed =
          isAssociated &&
          hangsBelow(targetPosition, sourcePosition, layoutDirection)
        const hanging =
          reversed ||
          (isAssociated &&
            hangsBelow(sourcePosition, targetPosition, layoutDirection))
        const { sourceHandle, targetHandle } = hanging
          ? {
              sourceHandle: "association-source-trunk",
              targetHandle: "association-target-left",
            }
          : isAssociated
            ? resolveAssociationHandleIds(sourcePosition, targetPosition)
            : { sourceHandle: "lineage-source", targetHandle: "lineage-target" }
        return [
          {
            animated: false,
            className: [
              `resource-graph-edge-${kind}`,
              enteringEdgeIds.has(edge.id)
                ? "resource-graph-edge-entering"
                : "",
              highlighted ? "resource-graph-edge-highlighted" : "",
              dimmed ? "resource-graph-edge-dimmed" : "",
            ]
              .filter(Boolean)
              .join(" "),
            data: { highlighted, relationship: edge.relationship },
            deletable: false,
            id: edge.id,
            markerStart:
              kind === "is_part_of"
                ? highlighted
                  ? "resource-graph-part-of-highlighted"
                  : "resource-graph-part-of"
                : undefined,
            markerEnd:
              kind === "is_derived_from" || kind === "unspecified"
                ? {
                    color: edgeColor,
                    height: edgeMetrics.markerSize,
                    type: MarkerType.ArrowClosed,
                    width: edgeMetrics.markerSize,
                  }
                : undefined,
            pathOptions:
              edge.relationship === "parent"
                ? {
                    borderRadius: edgeMetrics.cornerRadius,
                    stepPosition: lineageBendPosition(
                      sourcePosition,
                      targetPosition,
                      layoutDirection,
                      edgeMetrics.layerGap
                    ),
                  }
                : { borderRadius: edgeMetrics.cornerRadius },
            reconnectable: false,
            selectable: false,
            source: reversed ? edge.target : edge.source,
            sourceHandle,
            target: reversed ? edge.source : edge.target,
            targetHandle,
            type: isAssociated && !hanging ? "default" : "smoothstep",
          },
        ]
      }),
    [
      edgeMetrics,
      enteringEdgeIds,
      graph.edges,
      highlight,
      layoutDirection,
      layoutPositions,
    ]
  )
  const edgeKinds = useMemo(
    () => new Set(graph.edges.map(graphEdgeKind)),
    [graph.edges]
  )

  return (
    <div
      className="resource-graph-surface relative overflow-hidden rounded-xl border"
      onKeyDownCapture={(event) => {
        if (event.key === "Tab") setKeyboardNavigation(true)
      }}
      onPointerDownCapture={() => setKeyboardNavigation(false)}
    >
      <div className="resource-graph-toolbar">
        <GraphFilterMenu display={display} onDisplayChange={onDisplayChange} />
        <GraphViewToolbar
          display={display}
          fullscreen={fullscreen}
          onCenter={centerCurrent}
          onDisplayChange={onDisplayChange}
          onFit={fitAll}
          onResetLayout={resetLayout}
          onToggleFullscreen={toggleFullscreen}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
        />
      </div>
      <GraphEdgeMarkers />
      <div
        className="resource-graph-viewport"
        onWheel={(event) => {
          if (fullscreen || event.ctrlKey || event.metaKey) return
          showZoomHint()
        }}
        ref={surface}
      >
        <ReactFlow<ResourceFlowNode, ResourceFlowEdge>
          aria-describedby="resource-graph-instructions"
          aria-label={`Graph of ${graph.nodes.length} resources and ${graph.edges.length} relationships`}
          ariaLabelConfig={graphAriaLabels}
          forceColorMode={theme === "system" ? undefined : theme}
          className="resource-graph-canvas"
          edges={flowEdges}
          edgesFocusable={false}
          elementsSelectable={false}
          maxZoom={zoomRange.max}
          minZoom={zoomRange.min}
          nodeTypes={nodeTypes}
          nodes={flowNodes}
          nodesConnectable={false}
          nodesDraggable
          onKeyDown={handleGraphKeyDown}
          onInit={handleInit}
          onNodeDoubleClick={handleNodeDoubleClick}
          onNodeDragStart={handleNodeDragStart}
          onNodeDragStop={handleNodeDragStop}
          onNodesChange={handleNodesChange}
          onNodeClick={handleNodeClick}
          onNodeMouseEnter={handleNodeMouseEnter}
          onNodeMouseLeave={handleNodeMouseLeave}
          onPaneClick={handlePaneClick}
          onlyRenderVisibleElements={
            !keyboardNavigation &&
            graph.nodes.length >= GRAPH_VIEWPORT_CULLING_NODE_THRESHOLD
          }
          preventScrolling={fullscreen}
          proOptions={reactFlowProOptions}
          zoomOnScroll={fullscreen}
          zoomOnDoubleClick={false}
        >
          <Background
            color="var(--graph-grid)"
            gap={20}
            size={1.25}
            variant={BackgroundVariant.Dots}
          />
        </ReactFlow>
        <span className="sr-only" id="resource-graph-instructions">
          The current resource is centered. Lineage flows from parent to child
          from top to bottom unless horizontal orientation is selected. An arrow
          points to a derived resource, a diamond marks the whole that a part
          belongs to, and a dotted arrow has no specified type. Dashed edges
          show sample and dataset associations, and associated datasets sit
          beside their sample. Expansion controls load ancestors, descendants,
          or associated resources. Nodes can be repositioned by dragging. Hold
          Control, or Command on macOS, while scrolling to zoom; in fullscreen,
          scrolling zooms by itself. On touch screens, tap a node once to
          highlight its connections, and tap again to inspect it; use two
          fingers to pan or pinch to zoom, or double-tap and hold then drag
          vertically to zoom. Double-click a node, or focus it and press F, to
          center it. Press Enter or Space on a focused node to inspect it. Reset
          graph removes expanded resources and arranges the graph again.
        </span>
        {(touchHintVisible || zoomHint) && !fullscreen ? (
          <div
            aria-live="polite"
            className="resource-graph-hint pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-lg border bg-card/95 px-3 py-1.5 text-label-compact text-foreground shadow-sm"
            role="status"
          >
            {touchHintVisible ? "Use two fingers to move the graph" : zoomHint}
          </div>
        ) : null}
        {fullscreenError ? (
          <div
            className="resource-graph-layout-status absolute right-3 bottom-3 rounded-lg border border-destructive/40 bg-card px-2 py-1 text-label-compact text-destructive shadow-sm"
            role="alert"
          >
            Fullscreen is unavailable.
          </div>
        ) : loading || layoutPending ? (
          <div
            className="resource-graph-layout-status absolute right-3 bottom-3 flex items-center gap-1.5 rounded-lg border bg-card px-2 py-1 text-label-compact shadow-sm"
            role="status"
          >
            <PendingIcon />
            {loading ? "Loading" : "Arranging"}
          </div>
        ) : null}
      </div>
      <ResourceGraphLegend
        display={display}
        edgeKinds={edgeKinds}
        expandable={[...expansionModesByNode.values()].some(
          (modes) => modes.length > 0
        )}
        hiddenCount={hiddenCount}
      />
    </div>
  )
}

/** The diamond at the whole's end of a part-of edge, as in UML composition. */
function GraphEdgeMarkers() {
  return (
    <svg aria-hidden="true" className="resource-graph-markers">
      <defs>
        {["resource-graph-part-of", "resource-graph-part-of-highlighted"].map(
          (id) => (
            <marker
              className={id}
              id={id}
              key={id}
              markerHeight="10"
              markerUnits="userSpaceOnUse"
              markerWidth="16"
              orient="auto"
              refX="0"
              refY="5"
              viewBox="0 0 16 10"
            >
              <path d="M0,5 L8,0 L16,5 L8,10 Z" />
            </marker>
          )
        )}
      </defs>
    </svg>
  )
}

function cancelAnimationFrameRef(frame: { current: number | null }) {
  if (frame.current === null) return
  cancelAnimationFrame(frame.current)
  frame.current = null
}

function scheduleEntryReveal(
  frame: { current: number | null },
  generation: number,
  currentGeneration: { current: number },
  reveal: () => void
) {
  frame.current = requestAnimationFrame(() => {
    frame.current = requestAnimationFrame(() => {
      frame.current = null
      if (currentGeneration.current !== generation) return
      reveal()
    })
  })
}
