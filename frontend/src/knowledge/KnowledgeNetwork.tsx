import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Button, Empty, Select, Space } from "antd";
import {
  AimOutlined,
  ArrowRightOutlined,
  MinusOutlined,
  PlusOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import type {
  KnowledgeDomain,
  KnowledgeEntry,
} from "../api/generated/types.gen";
import {
  buildNetwork,
  networkSummary,
  nodeRadius,
  relationPath,
} from "./network";
import {
  initialViewport,
  zoomViewport,
  type NetworkViewport,
  type Point,
} from "./networkLayout";
import { domainLabel } from "./domains";
import "./knowledge-network.css";

export default function KnowledgeNetwork({
  entries,
  selected,
  onSelect,
  onOpen,
  projectName,
}: {
  entries: KnowledgeEntry[];
  selected: string | null;
  onSelect: (id: string | null) => void;
  onOpen: (entry: KnowledgeEntry) => void;
  projectName: string;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const canvas = useRef<SVGRectElement>(null);
  const [size, setSize] = useState({ width: 1100, height: 580 });
  const graphId = useId();
  const summary = useMemo(() => networkSummary(entries), [entries]);
  const network = useMemo(
    () => buildNetwork(summary, size.width, size.height),
    [summary, size],
  );
  const [positions, setPositions] = useState<Record<string, Point>>({});
  const [view, setView] = useState<NetworkViewport>(initialViewport);
  const viewRef = useRef(view);
  const motionFrame = useRef<number | null>(null);
  const [openingEntries, setOpeningEntries] = useState("");
  const [selectedEdge, setSelectedEdge] = useState<number | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    key: number;
    kind: "node" | "edge" | "canvas";
    x: number;
    y: number;
    radius: number;
  } | null>(null);
  const feedbackSequence = useRef(0);
  const drag = useRef<{
    id: string | null;
    pointer: number;
    client: Point;
    start: Point;
    position: Point;
    view: NetworkViewport;
    moved: boolean;
  } | null>(null);
  const entryKey = entries
    .map((entry) => `${entry.id}:${entry.revision}`)
    .join(",");
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const update = () => {
      const { width: stageWidth, height: stageHeight } =
        element.getBoundingClientRect();
      const width = Math.max(240, Math.round(stageWidth));
      const height = Math.round(stageHeight);
      if (!stageWidth || !height) return;
      setSize((current) =>
        current.width === width && current.height === height
          ? current
          : { width, height },
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const element = stage.current;
    if (!element || !entryKey || !("IntersectionObserver" in window)) return;
    let timer: number | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry || entry.intersectionRatio < 0.15) return;
        setOpeningEntries(entryKey);
        timer = window.setTimeout(() => setOpeningEntries(""), 900);
        observer.disconnect();
      },
      { threshold: 0.15 },
    );
    observer.observe(element);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [entryKey]);
  useEffect(() => {
    setPositions({});
    updateViewport(initialViewport);
    setSelectedEdge(null);
    setFeedback(null);
    return stopViewportMotion;
  }, [entryKey, size]);
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 800);
    return () => window.clearTimeout(timer);
  }, [feedback]);
  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const anchor = localPoint(event.clientX, event.clientY);
      zoomAt(
        Math.exp(-Math.max(-100, Math.min(100, event.deltaY)) * 0.002),
        anchor,
      );
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [network.nodes.length]);
  const points = new Map(
    network.nodes.map((node) => [node.id, { ...node, ...positions[node.id] }]),
  );
  const focusedNode = selected ? points.get(selected) : undefined;
  const selectedRelations = selected
    ? entries.filter(
        (entry) => entry.subject === selected || entry.object === selected,
      )
    : [];
  const focus = selected ?? hovered;
  const allPoints = new Map<string, Point>([
    ...points,
    ...network.anchors.map((anchor) => [anchor.id, anchor] as const),
  ]);
  const neighbors = new Set(
    summary.flatMap((entry) =>
      entry.subject === focus
        ? [entry.object]
        : entry.object === focus
          ? [entry.subject]
          : [],
    ),
  );
  function localPoint(clientX: number, clientY: number): Point {
    const transform = svg.current?.getScreenCTM();
    if (!transform) return { x: size.width / 2, y: size.height / 2 };
    return new DOMPoint(clientX, clientY).matrixTransform(transform.inverse());
  }
  function coordinate(clientX: number, clientY: number): Point {
    const local = localPoint(clientX, clientY),
      current = viewRef.current;
    return {
      x: (local.x - current.x) / current.zoom,
      y: (local.y - current.y) / current.zoom,
    };
  }
  function updateViewport(next: NetworkViewport) {
    viewRef.current = next;
    setView(next);
  }
  function stopViewportMotion() {
    if (motionFrame.current === null) return;
    window.cancelAnimationFrame(motionFrame.current);
    motionFrame.current = null;
  }
  function zoomAt(factor: number, point: Point) {
    stopViewportMotion();
    updateViewport(zoomViewport(viewRef.current, factor, point));
  }
  function moveViewport(target: NetworkViewport, onArrival: () => void) {
    stopViewportMotion();
    const start = viewRef.current;
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      (start.x === target.x &&
        start.y === target.y &&
        start.zoom === target.zoom)
    ) {
      updateViewport(target);
      onArrival();
      return;
    }
    const entered = performance.now();
    const duration = 420;
    const step = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - entered) / duration));
      if (progress === 1) {
        motionFrame.current = null;
        updateViewport(target);
        onArrival();
        return;
      }
      const eased = 1 - (1 - progress) ** 4;
      updateViewport({
        x: start.x + (target.x - start.x) * eased,
        y: start.y + (target.y - start.y) * eased,
        zoom: start.zoom + (target.zoom - start.zoom) * eased,
      });
      motionFrame.current = window.requestAnimationFrame(step);
    };
    motionFrame.current = window.requestAnimationFrame(step);
  }
  function showFeedback(
    kind: "node" | "edge" | "canvas",
    point: Point,
    radius: number,
  ) {
    setFeedback({ key: ++feedbackSequence.current, kind, ...point, radius });
  }
  function selectNode(id: string) {
    const node = points.get(id)!;
    stopViewportMotion();
    setSelectedEdge(null);
    showFeedback("node", node, nodeRadius(node.degree) + 12);
    onSelect(selected === id ? null : id);
  }
  function clearNode() {
    stopViewportMotion();
    setSelectedEdge(null);
    setFeedback(null);
    onSelect(null);
  }
  function locateNode(id: string) {
    const node = points.get(id);
    if (!node) return;
    setSelectedEdge(null);
    setFeedback(null);
    onSelect(id);
    const zoom = Math.max(1.45, viewRef.current.zoom);
    moveViewport(
      {
        zoom,
        x: size.width / 2 - node.x * zoom,
        y: size.height / 2 - node.y * zoom,
      },
      () => showFeedback("node", node, nodeRadius(node.degree) + 12),
    );
  }
  function openRelation(entry: KnowledgeEntry) {
    const from = points.get(entry.subject);
    const to = points.get(entry.object);
    if (from && to && network.edges.some(({ id }) => id === entry.id)) {
      showFeedback(
        "edge",
        { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 },
        19,
      );
      setSelectedEdge(entry.id);
    }
    onOpen(entry);
  }
  function startDrag(id: string | null, event: React.PointerEvent<SVGElement>) {
    if (event.button !== 0 || drag.current) return;
    event.preventDefault();
    stopViewportMotion();
    const start = localPoint(event.clientX, event.clientY);
    drag.current = {
      id,
      pointer: event.pointerId,
      client: { x: event.clientX, y: event.clientY },
      start,
      position: id ? points.get(id)! : { x: 0, y: 0 },
      view: { ...viewRef.current },
      moved: false,
    };
    svg.current?.setPointerCapture(event.pointerId);
  }
  function reset() {
    setPositions({});
    clearNode();
    updateViewport(initialViewport);
  }
  const pairCounts = new Map<string, number>();
  const pairLanes = new Map<number, number>();
  for (const entry of summary) {
    const key = [entry.subject, entry.object].sort().join("\0");
    pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
  }
  const pairIndices = new Map<string, number>();
  for (const entry of summary) {
    const key = [entry.subject, entry.object].sort().join("\0");
    const index = pairIndices.get(key) ?? 0;
    pairLanes.set(
      entry.id,
      (index - (pairCounts.get(key)! - 1) / 2) *
        (entry.subject < entry.object ? 1 : -1),
    );
    pairIndices.set(key, index + 1);
  }
  const labelBoxes: { x: number; y: number; width: number; height: number }[] =
    [];
  const anchorLabels = new Map<string, Point>();
  const circles = [
    ...network.anchors.map((anchor) => ({
      ...anchor,
      radius: anchor.radius + 4,
    })),
    ...points.values(),
  ].map((node) => ({
    x: node.x,
    y: node.y,
    radius: "radius" in node ? node.radius : nodeRadius(node.degree) + 3,
  }));
  const intersects = (
    a: { x: number; y: number; width: number; height: number },
    b: { x: number; y: number; width: number; height: number },
  ) =>
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y;
  for (const anchor of network.anchors) {
    const width = anchor.label.length * 11;
    const gap = anchor.radius + 18;
    const candidates = [
      { x: 0, y: gap },
      { x: 0, y: -gap + 4 },
      { x: -anchor.radius - width / 2 - 9, y: 4 },
      { x: anchor.radius + width / 2 + 9, y: 4 },
      { x: -width / 2, y: gap },
      { x: width / 2, y: -gap + 4 },
    ]
      .map((point, index) => {
        const box = {
          x: anchor.x + point.x - width / 2,
          y: anchor.y + point.y - 12,
          width,
          height: 16,
        };
        const score =
          index * 0.05 +
          labelBoxes.filter((other) =>
            intersects(box, {
              ...other,
              x: other.x - 5,
              width: other.width + 10,
              height: other.height + 3,
            }),
          ).length *
            10 +
          circles.filter((circle) =>
            intersects(box, {
              x: circle.x - circle.radius,
              y: circle.y - circle.radius,
              width: circle.radius * 2,
              height: circle.radius * 2,
            }),
          ).length *
            3 +
          (box.x < 12 || box.x + box.width > size.width - 12 ? 30 : 0);
        return { point, box, score };
      })
      .sort((a, b) => a.score - b.score);
    anchorLabels.set(anchor.id, candidates[0]!.point);
    labelBoxes.push(candidates[0]!.box);
  }
  const overviewLabels = new Set<string>();
  const nodeLabels = new Map<string, Point>();
  const labelBudget = view.zoom >= 1.6 ? 20 : size.width < 650 ? 4 : 9;
  const candidates = [...points.values()].sort(
    (a, b) =>
      b.degree - a.degree ||
      Number(b.representative) - Number(a.representative) ||
      a.id.length - b.id.length ||
      a.id.localeCompare(b.id),
  );
  for (const node of candidates) {
    if (overviewLabels.size >= labelBudget || view.zoom < 0.85) break;
    const width = Math.min(node.id.length, 12) * 10;
    const radius = nodeRadius(node.degree);
    const placement = [
      { x: 0, y: radius + 17 },
      { x: 0, y: -radius - 8 },
      { x: -radius - width / 2 - 6, y: 4 },
      { x: radius + width / 2 + 6, y: 4 },
    ]
      .map((point) => ({
        point,
        box: {
          x: node.x + point.x - width / 2,
          y: node.y + point.y - 11,
          width,
          height: 16,
        },
      }))
      .find(
        ({ box }) =>
          box.x >= 8 &&
          box.x + box.width <= size.width - 8 &&
          !labelBoxes.some((other) =>
            intersects(box, {
              ...other,
              x: other.x - 5,
              width: other.width + 10,
              height: other.height + 6,
            }),
          ) &&
          !circles.some((circle) =>
            intersects(box, {
              x: circle.x - circle.radius,
              y: circle.y - circle.radius,
              width: circle.radius * 2,
              height: circle.radius * 2,
            }),
          ),
      );
    if (!placement) continue;
    overviewLabels.add(node.id);
    nodeLabels.set(node.id, placement.point);
    labelBoxes.push(placement.box);
  }
  return (
    <section className="knowledge-atlas" aria-label="知识关系网络">
      <div className="knowledge-network-heading">
        <div>
          <h2>知识图谱</h2>
          <p className="knowledge-atlas-project">
            当前项目 <strong>{projectName}</strong>
          </p>
        </div>
        <Select
          className="knowledge-network-search"
          aria-label="查找图中节点"
          placeholder="搜索图中概念"
          prefix={<SearchOutlined aria-hidden="true" />}
          disabled={!network.nodes.length}
          allowClear
          showSearch={{ optionFilterProp: "label" }}
          value={selected && points.has(selected) ? selected : undefined}
          options={network.nodes.map((node) => ({
            value: node.id,
            label: node.id,
          }))}
          onChange={(id: string | undefined) =>
            id ? locateNode(id) : clearNode()
          }
        />
      </div>
      <div
        className={`knowledge-atlas-workbench ${network.nodes.length ? "" : "is-empty"}`}
      >
        <div
          className={`knowledge-network-stage ${entryKey && openingEntries === entryKey ? "is-opening" : ""}`}
          ref={stage}
        >
          {network.nodes.length > 0 && (
            <Space size={4} className="knowledge-network-controls">
              <Button
                aria-label="缩小知识网络"
                icon={<MinusOutlined />}
                disabled={view.zoom <= 0.55}
                onClick={() =>
                  zoomAt(1 / 1.2, { x: size.width / 2, y: size.height / 2 })
                }
              />
              <output
                className="knowledge-network-scale"
                aria-label="知识网络缩放比例"
              >
                {Math.round(view.zoom * 100)}%
              </output>
              <Button
                aria-label="放大知识网络"
                icon={<PlusOutlined />}
                disabled={view.zoom >= 3.5}
                onClick={() =>
                  zoomAt(1.2, { x: size.width / 2, y: size.height / 2 })
                }
              />
              <Button
                aria-label="重置知识网络"
                icon={<AimOutlined />}
                onClick={reset}
              >
                全图
              </Button>
            </Space>
          )}
          {network.nodes.length ? (
            <svg
              ref={svg}
              className={`knowledge-network-svg ${view.zoom < 0.8 ? "is-zoomed-out" : ""}`}
              viewBox={`0 0 ${size.width} ${size.height}`}
              aria-label="可交互知识图谱"
              onPointerDown={(event) => {
                if (
                  event.target === canvas.current ||
                  event.target === svg.current
                )
                  startDrag(null, event);
              }}
              onPointerMove={(event) => {
                const start = drag.current;
                if (start?.pointer !== event.pointerId) return;
                if (
                  Math.hypot(
                    event.clientX - start.client.x,
                    event.clientY - start.client.y,
                  ) > 4
                )
                  start.moved = true;
                if (!start.moved) return;
                const point = localPoint(event.clientX, event.clientY);
                const delta = {
                  x: point.x - start.start.x,
                  y: point.y - start.start.y,
                };
                if (start.id === null)
                  updateViewport({
                    ...start.view,
                    x: start.view.x + delta.x,
                    y: start.view.y + delta.y,
                  });
                else
                  setPositions((current) => ({
                    ...current,
                    [start.id!]: {
                      x: start.position.x + delta.x / start.view.zoom,
                      y: start.position.y + delta.y / start.view.zoom,
                    },
                  }));
              }}
              onPointerUp={(event) => {
                const start = drag.current;
                if (start?.pointer !== event.pointerId) return;
                if (!start.moved) {
                  if (start.id) selectNode(start.id);
                  else {
                    clearNode();
                    setHovered(null);
                    showFeedback(
                      "canvas",
                      coordinate(event.clientX, event.clientY),
                      16,
                    );
                  }
                }
                drag.current = null;
                if (svg.current?.hasPointerCapture(event.pointerId))
                  svg.current.releasePointerCapture(event.pointerId);
              }}
              onPointerCancel={(event) => {
                if (drag.current?.pointer === event.pointerId)
                  drag.current = null;
              }}
              onLostPointerCapture={(event) => {
                if (drag.current?.pointer === event.pointerId)
                  drag.current = null;
              }}
            >
              <defs>
                <pattern
                  id={`${graphId}-grid`}
                  width="24"
                  height="24"
                  patternUnits="userSpaceOnUse"
                  patternTransform="matrix(1 .07 -.32 .86 0 0)"
                >
                  <path
                    d="M 24 0 H 0 V 24"
                    fill="none"
                    stroke="#6f908b"
                    strokeOpacity=".14"
                  />
                </pattern>
                <radialGradient
                  id={`${graphId}-node-light`}
                  cx="29%"
                  cy="22%"
                  r="82%"
                >
                  <stop offset="0%" stopColor="#fff" stopOpacity=".94" />
                  <stop offset="26%" stopColor="#fff" stopOpacity=".48" />
                  <stop offset="53%" stopColor="#fff" stopOpacity=".035" />
                  <stop offset="77%" stopColor="#112d40" stopOpacity=".17" />
                  <stop offset="100%" stopColor="#101d2b" stopOpacity=".65" />
                </radialGradient>
                <radialGradient id={`${graphId}-depth-shadow`}>
                  <stop offset="6%" stopColor="#233b49" stopOpacity=".45" />
                  <stop offset="100%" stopColor="#233b49" stopOpacity="0" />
                </radialGradient>
                <linearGradient
                  id={`${graphId}-anchor-light`}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#fff" stopOpacity=".74" />
                  <stop offset="42%" stopColor="#fff" stopOpacity=".11" />
                  <stop offset="58%" stopColor="#112d40" stopOpacity=".19" />
                  <stop offset="100%" stopColor="#112d40" stopOpacity=".62" />
                </linearGradient>
              </defs>
              <rect
                ref={canvas}
                className="knowledge-network-canvas"
                width={size.width}
                height={size.height}
                fill={`url(#${graphId}-grid)`}
              />
              <g
                className="knowledge-network-viewport"
                transform={`translate(${view.x} ${view.y}) scale(${view.zoom})`}
              >
                {network.communities.slice(0, 4).map((community) => {
                  const group = community.map((id) => points.get(id)!);
                  const xs = group.map(({ x }) => x);
                  const ys = group.map(({ y }) => y);
                  const minX = Math.min(...xs),
                    maxX = Math.max(...xs);
                  const minY = Math.min(...ys),
                    maxY = Math.max(...ys);
                  const rx = Math.max(35, (maxX - minX) * 0.62 + 14);
                  const ry = Math.max(31, (maxY - minY) * 0.61 + 15);
                  return (
                    <g
                      key={community[0]}
                      className="knowledge-atlas-contours"
                      transform={`translate(${(minX + maxX) / 2} ${(minY + maxY) / 2})`}
                      style={{ color: group[0]!.color }}
                      aria-hidden="true"
                    >
                      <ellipse rx={rx} ry={ry} />
                      <ellipse rx={rx + 8} ry={ry + 8} />
                      <ellipse rx={rx + 16} ry={ry + 16} />
                    </g>
                  );
                })}
                {network.navigation.map((link) => {
                  const from = allPoints.get(link.from)!,
                    to = allPoints.get(link.to)!;
                  return (
                    <path
                      key={`${link.from}:${link.to}`}
                      className={`knowledge-navigation-link ${focus ? "is-muted" : ""} is-${link.kind}`}
                      d={relationPath(from, to)}
                    >
                      <title>领域归属</title>
                    </path>
                  );
                })}
                {network.edges.map((entry) => {
                  const from = points.get(entry.subject)!,
                    to = points.get(entry.object)!;
                  const active = !focus || focus === from.id || focus === to.id;
                  const path = relationPath(from, to, pairLanes.get(entry.id));
                  return (
                    <g
                      key={entry.id}
                      className={`knowledge-network-edge ${active ? "" : "is-muted"} ${selectedEdge === entry.id ? "is-selected" : ""} ${focus && active ? "is-focused" : ""}`}
                      role="button"
                      tabIndex={0}
                      aria-label={`查看关系：${entry.title}`}
                      aria-pressed={selectedEdge === entry.id}
                      onClick={() => openRelation(entry)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          openRelation(entry);
                        }
                      }}
                    >
                      <path className="knowledge-edge-hit" d={path} />
                      <path
                        className="knowledge-edge-line"
                        d={path}
                        pathLength={100}
                      />
                      {selected && active && feedback?.kind === "node" && (
                        <path
                          key={feedback.key}
                          className={`knowledge-edge-trace ${to.id === selected && from.id !== to.id ? "is-reverse" : ""}`}
                          d={path}
                          pathLength={100}
                          aria-hidden="true"
                        />
                      )}
                      <text
                        x={(from.x + to.x) / 2}
                        y={(from.y + to.y) / 2 - 8}
                        textAnchor="middle"
                      >
                        {entry.predicate.length > 12
                          ? `${entry.predicate.slice(0, 11)}…`
                          : entry.predicate}
                      </text>
                      <title>{`${entry.subject} → ${entry.predicate} → ${entry.object}`}</title>
                    </g>
                  );
                })}
                {[...points.values()].map((node) => {
                  const radius = nodeRadius(node.degree);
                  const active = selected === node.id || hovered === node.id;
                  const labeled =
                    active ||
                    neighbors.has(node.id) ||
                    overviewLabels.has(node.id);
                  return (
                    <g
                      key={node.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`筛选节点：${node.id}`}
                      aria-pressed={selected === node.id}
                      className={`knowledge-network-node ${selected === node.id ? "is-selected" : ""} ${labeled ? "is-labeled" : ""} ${focus && !active && !neighbors.has(node.id) ? "is-muted" : ""} ${node.primary ? "is-primary" : ""}`}
                      style={{ color: node.color }}
                      transform={`translate(${node.x} ${node.y})`}
                      onPointerDown={(event) => startDrag(node.id, event)}
                      onPointerEnter={() => setHovered(node.id)}
                      onPointerLeave={() => setHovered(null)}
                      onFocus={() => setHovered(node.id)}
                      onBlur={() => setHovered(null)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          selectNode(node.id);
                        }
                        const shift: Record<string, [number, number]> = {
                          ArrowLeft: [-14, 0],
                          ArrowRight: [14, 0],
                          ArrowUp: [0, -14],
                          ArrowDown: [0, 14],
                        };
                        const delta = shift[event.key];
                        if (delta) {
                          event.preventDefault();
                          setPositions((current) => ({
                            ...current,
                            [node.id]: {
                              x: node.x + delta[0],
                              y: node.y + delta[1],
                            },
                          }));
                        }
                      }}
                    >
                      <ellipse
                        className="knowledge-node-shadow"
                        cx={radius * 0.32}
                        cy={radius * 0.92}
                        rx={radius * 1.22}
                        ry={radius * 0.57}
                        fill={`url(#${graphId}-depth-shadow)`}
                        aria-hidden="true"
                      />
                      <circle className="knowledge-node-halo" r={radius + 8} />
                      <circle className="knowledge-node-core" r={radius} />
                      <circle
                        className="knowledge-node-light"
                        r={radius - 0.55}
                        fill={`url(#${graphId}-node-light)`}
                        aria-hidden="true"
                      />
                      <text
                        x={nodeLabels.get(node.id)?.x ?? 0}
                        y={nodeLabels.get(node.id)?.y ?? radius + 17}
                        textAnchor="middle"
                      >
                        {node.id.length > (active ? 24 : 12)
                          ? `${node.id.slice(0, active ? 23 : 11)}…`
                          : node.id}
                      </text>
                      <title>
                        {node.id} / {node.category} / {node.degree}{" "}
                        条关系。Enter 筛选，方向键移动。
                      </title>
                    </g>
                  );
                })}
                {network.anchors.map((anchor) => {
                  const domain = network.domains.find(
                    (item) => item.id === anchor.domain,
                  );
                  const fullLabel = domain?.label ?? anchor.label;
                  const facet = {
                    x: -anchor.radius * 0.7,
                    y: -anchor.radius * 0.7,
                    width: anchor.radius * 1.4,
                    height: anchor.radius * 1.4,
                    rx: 3,
                  };
                  return (
                    <g
                      key={anchor.id}
                      className={`knowledge-network-anchor ${anchor.domain === null ? "is-root" : ""} ${selected ? "is-muted" : ""}`}
                      transform={`translate(${anchor.x} ${anchor.y})`}
                      style={{ color: anchor.color }}
                      aria-hidden="true"
                    >
                      <circle
                        className="knowledge-anchor-halo"
                        r={anchor.radius + 6}
                      />
                      <rect
                        {...facet}
                        className="knowledge-anchor-depth"
                        transform="translate(1 3) rotate(45)"
                      />
                      <rect
                        {...facet}
                        className="knowledge-anchor-core"
                        transform="rotate(45)"
                      />
                      <rect
                        {...facet}
                        className="knowledge-node-light"
                        fill={`url(#${graphId}-anchor-light)`}
                        transform="rotate(45)"
                      />
                      <text
                        x={anchorLabels.get(anchor.id)!.x}
                        y={anchorLabels.get(anchor.id)!.y}
                        textAnchor="middle"
                      >
                        {anchor.label}
                      </text>
                      <title>{fullLabel}</title>
                    </g>
                  );
                })}
                {feedback && (
                  <g
                    key={feedback.key}
                    className={`knowledge-network-feedback is-${feedback.kind}`}
                    transform={`translate(${feedback.x} ${feedback.y})`}
                    aria-hidden="true"
                  >
                    <circle
                      className="knowledge-click-inner"
                      r={feedback.radius}
                    />
                    <circle
                      className="knowledge-click-outer"
                      r={feedback.radius + 6}
                    />
                  </g>
                )}
              </g>
            </svg>
          ) : (
            <Empty description="当前检索范围没有可展示的知识关系" />
          )}
        </div>
        {network.nodes.length > 0 && (
          <aside
            className="knowledge-atlas-index"
            aria-label={selected ? "关联知识" : "概念索引"}
          >
            {selected ? (
              <>
                <div className="knowledge-atlas-index-heading">
                  <h3>关联知识</h3>
                  <Button size="small" type="link" onClick={clearNode}>
                    清除筛选
                  </Button>
                </div>
                <p className="knowledge-atlas-current">
                  正在查看
                  <strong>{selected}</strong>
                </p>
                <p className="knowledge-atlas-index-meta">
                  {focusedNode
                    ? `${domainLabel(focusedNode.domain as KnowledgeDomain)} · `
                    : ""}
                  {selectedRelations.length} 条关联关系
                </p>
                <ul>
                  {selectedRelations.map((entry) => (
                    <li key={entry.id}>
                      <button
                        type="button"
                        aria-label={`打开知识：${entry.title}`}
                        onClick={() => openRelation(entry)}
                      >
                        <span>
                          <strong>
                            {entry.subject === selected
                              ? entry.object
                              : entry.subject}
                          </strong>
                          <small>
                            {entry.predicate} · {entry.sources.length} 个来源
                          </small>
                        </span>
                        <ArrowRightOutlined aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                <div className="knowledge-atlas-index-heading">
                  <h3>概念索引</h3>
                </div>
                <ul>
                  {network.nodes.slice(0, 5).map((node) => (
                    <li key={node.id}>
                      <button type="button" onClick={() => locateNode(node.id)}>
                        <i
                          aria-hidden="true"
                          style={{ backgroundColor: node.color }}
                        />
                        <span>
                          <strong>{node.id}</strong>
                          <small>图中 {node.degree} 条关系</small>
                        </span>
                        <ArrowRightOutlined aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </aside>
        )}
      </div>
      <footer className="knowledge-network-legend">
        <div>
          <span>
            <i className="knowledge-line-key" />
            知识关系
          </span>
          <span>
            <i className="knowledge-line-key is-navigation" />
            领域归属
          </span>
        </div>
        <small>
          {network.nodes.length} 个概念 ·{" "}
          {network.edges.length === entries.length
            ? `${entries.length} 条关系`
            : `显示 ${network.edges.length} / ${entries.length} 条关系`}
        </small>
      </footer>
    </section>
  );
}
