import { Button, Checkbox, Input, Popover, Select, Space } from "antd";
import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  resizeCompositionLegend,
  type CompositionLegendItem,
} from "../../map-composition/legend";
import {
  drawCompositionPreview,
  type CompositionPreviewFrameId,
  type CompositionPreviewImage,
} from "../../map-composition/render";
import { previewDpi } from "./useCompositionMapPreview";
import {
  panMapBounds,
  type MapBounds,
  type MapCompositionLayout,
} from "../../map-composition/layout";
import {
  distributeElements,
  elementBox,
  elementNames,
  elementOrder,
  patchElement,
  translateElements,
} from "../../map-composition/editing";
import { createUuid } from "../../utils/uuid";
import type { LoadedLayerGroup } from "../../types";
import {
  extractCoordinates,
  geometryForLoadedLayerExtent,
} from "../../utils/geometry";
import { BoxEditor, Field } from "./CompositionFieldEditors";
import CompositionLayerTree, {
  type TreeSelection,
} from "./CompositionLayerTree";
import CompositionSettings from "./CompositionSettings";
import CompositionLegendSettings from "./CompositionLegendSettings";
import "../../styles/composition-canvas.css";

interface PreviewFrame {
  image?: CompositionPreviewImage;
  pending: boolean;
  error?: string;
  retry?: () => void;
}
type Props = {
  layout: MapCompositionLayout;
  frames: Record<CompositionPreviewFrameId, PreviewFrame>;
  legendItems: CompositionLegendItem[];
  groups?: LoadedLayerGroup[];
  liveMapBounds: MapBounds;
  onChange: (
    update: (layout: MapCompositionLayout) => MapCompositionLayout,
  ) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
};
export default function CompositionCanvas({
  layout,
  frames,
  legendItems,
  groups = [],
  liveMapBounds,
  onChange,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}: Props) {
  const { i18n } = useTranslation();
  const english =
    i18n.resolvedLanguage?.toLowerCase().startsWith("en") ?? false;
  const [selected, setSelected] = useState<string[]>([]);
  const [treeSelection, setTreeSelection] = useState<TreeSelection>();
  const [draft, setDraft] = useState<MapCompositionLayout | null>(null);
  const [snap, setSnap] = useState(true);
  const [zoom, setZoom] = useState(100);
  const [mapContentMode, setMapContentMode] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const draftFrame = useRef<number | null>(null);
  const gesture = useRef<{
    x: number;
    y: number;
    scaleX: number;
    scaleY: number;
    layout: MapCompositionLayout;
    ids: string[];
    resize: boolean;
    next: MapCompositionLayout;
  } | null>(null);
  const current = draft ?? layout;
  const order = elementOrder(current);
  const active = selected[0] ? elementBox(current, selected[0]) : undefined;
  const locked = selected.some((id) => layout.editor.locked.includes(id));
  const layer = treeSelection?.layerId
    ? groups
        .flatMap((group) => group.children)
        .find(({ id }) => id === treeSelection.layerId)
    : undefined;
  const layerExtent = layer && geometryForLoadedLayerExtent(layer);
  const mainImage = frames.mapFrame.image;
  const overviewImage = frames.overview.image;

  useLayoutEffect(() => {
    if (!preview.current) return;
    drawCompositionPreview(
      preview.current,
      current,
      legendItems,
      { mapFrame: mainImage, overview: overviewImage },
      previewDpi,
    );
  }, [current, legendItems, mainImage, overviewImage]);
  useLayoutEffect(
    () => () => {
      if (draftFrame.current !== null)
        window.cancelAnimationFrame(draftFrame.current);
    },
    [],
  );

  function selectCanvas(ids: string[]) {
    setTreeSelection(undefined);
    setSelected(ids);
  }

  function selectTree(selection: TreeSelection, extend: boolean) {
    if (selection.elementId === selection.key) {
      selectCanvas(
        extend
          ? selected.includes(selection.key)
            ? selected.filter((id) => id !== selection.key)
            : [...selected, selection.key]
          : [selection.key],
      );
      return;
    }
    setTreeSelection(selection);
    setSelected([selection.elementId]);
  }

  function begin(event: PointerEvent<HTMLElement>, id: string, resize = false) {
    event.stopPropagation();
    if (event.button !== 0) return;
    const ids = event.shiftKey
      ? selected.includes(id)
        ? selected.filter((k) => k !== id)
        : [...selected, id]
      : selected.includes(id)
        ? selected
        : [id];
    selectCanvas(ids);
    event.currentTarget.focus();
    if (layout.editor.locked.includes(id) || !ids.length) return;
    const rect = page.current!.getBoundingClientRect();
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      x: event.clientX,
      y: event.clientY,
      scaleX: layout.page.widthMm / rect.width,
      scaleY: layout.page.heightMm / rect.height,
      layout,
      ids,
      resize,
      next: layout,
    };
  }
  function move(event: PointerEvent<HTMLElement>) {
    const g = gesture.current;
    if (!g) return;
    const round = (n: number) => (snap ? Math.round(n / 2) * 2 : n);
    const offsetX = (event.clientX - g.x) * g.scaleX;
    const offsetY = (event.clientY - g.y) * g.scaleY;
    const dx = round(offsetX);
    const dy = round(offsetY);
    if (g.resize && g.ids[0] === "legend") {
      g.next = resizeCompositionLegend(g.layout, dx, dy);
    } else if (g.resize) {
      const id = g.ids[0]!;
      const b = elementBox(g.layout, id);
      g.next = patchElement(g.layout, id, {
        widthMm: Math.max(
          2,
          Math.min(g.layout.page.widthMm - b.xMm, b.widthMm + dx),
        ),
        heightMm: Math.max(
          2,
          Math.min(g.layout.page.heightMm - b.yMm, b.heightMm + dy),
        ),
      });
    } else if (
      mapContentMode &&
      g.ids.length === 1 &&
      (g.ids[0] === "mapFrame" || g.ids[0] === "overview")
    ) {
      const id = g.ids[0];
      const frame = g.layout[id];
      g.next = {
        ...g.layout,
        [id]: {
          ...frame,
          bounds: panMapBounds(
            frame.bounds,
            -offsetX / frame.widthMm,
            offsetY / frame.heightMm,
          ),
        },
      };
    } else g.next = translateElements(g.layout, g.ids, dx, dy);
    if (draftFrame.current === null) {
      draftFrame.current = window.requestAnimationFrame(() => {
        draftFrame.current = null;
        setDraft(gesture.current?.next ?? null);
      });
    }
  }
  function end(cancel = false) {
    const g = gesture.current;
    gesture.current = null;
    if (draftFrame.current !== null) {
      window.cancelAnimationFrame(draftFrame.current);
      draftFrame.current = null;
    }
    setDraft(null);
    if (g && !cancel && g.next !== g.layout) onChange(() => g.next);
  }
  function text(copy = false) {
    const source = active && "fontSizePt" in active ? active : layout.note;
    const id = `text-${createUuid()}`;
    onChange((l) => ({
      ...l,
      extraTexts: [
        ...l.extraTexts,
        {
          ...l.note,
          ...source,
          id,
          enabled: true,
          text: copy ? (source.text ?? "文字") : "文字",
          xMm: Math.min(l.page.widthMm - 62, (source.xMm ?? 20) + 5),
          yMm: Math.min(l.page.heightMm - 15, (source.yMm ?? 20) + 5),
          widthMm: 60,
          heightMm: 12,
          fontSizePt: 10,
          align: "left",
        },
      ],
    }));
    selectCanvas([id]);
  }
  function visibility() {
    onChange((l) =>
      selected.reduce(
        (n, id) =>
          l.editor.locked.includes(id)
            ? n
            : patchElement(n, id, { enabled: false }),
        l,
      ),
    );
    selectCanvas([]);
  }
  return (
    <div
      className="composition-canvas"
      onKeyDown={(event) => {
        if (
          (event.target as HTMLElement).matches("input,textarea,select") ||
          (event.target as HTMLElement).closest(".ant-select, .ant-tree")
        )
          return;
        if (event.key === "Escape") {
          end(true);
          selectCanvas([]);
          return;
        }
        if (
          (event.ctrlKey || event.metaKey) &&
          event.key.toLowerCase() === "z"
        ) {
          event.preventDefault();
          if (event.shiftKey) onRedo();
          else onUndo();
        }
        if (
          (event.ctrlKey || event.metaKey) &&
          event.key.toLowerCase() === "y"
        ) {
          event.preventDefault();
          onRedo();
        }
        if (event.key === "Delete") {
          event.preventDefault();
          visibility();
        }
        const offset = {
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
          ArrowUp: [0, -1],
          ArrowDown: [0, 1],
        }[event.key];
        if (offset && selected.length) {
          event.preventDefault();
          onChange((l) =>
            translateElements(
              l,
              selected,
              offset[0]! * (event.shiftKey ? 10 : 1),
              offset[1]! * (event.shiftKey ? 10 : 1),
            ),
          );
        }
      }}
    >
      <Space wrap className="composition-canvas-tools">
        <Button disabled={!canUndo} onClick={onUndo}>
          撤销
        </Button>
        <Button disabled={!canRedo} onClick={onRedo}>
          重做
        </Button>
        <Button onClick={() => text()}>添加文字</Button>
        <Popover
          trigger="click"
          title="版面操作"
          content={
            <Space wrap className="composition-advanced-actions">
              <Button
                disabled={!active?.text || locked}
                onClick={() => text(true)}
              >
                复制文字
              </Button>
              <Button
                disabled={!selected.length}
                onClick={() =>
                  onChange((l) => ({
                    ...l,
                    editor: {
                      ...l.editor,
                      locked: locked
                        ? l.editor.locked.filter((id) => !selected.includes(id))
                        : [...new Set([...l.editor.locked, ...selected])],
                    },
                  }))
                }
              >
                {locked ? "解锁" : "锁定"}
              </Button>
              <Button
                disabled={!selected.length || locked}
                onClick={visibility}
              >
                隐藏
              </Button>
              <Button
                disabled={!selected.length || locked}
                onClick={() =>
                  onChange((l) => ({
                    ...l,
                    editor: {
                      ...l.editor,
                      order: [
                        ...elementOrder(l).filter(
                          (id) => !selected.includes(id),
                        ),
                        ...selected,
                      ],
                    },
                  }))
                }
              >
                置顶
              </Button>
              <Button
                disabled={!selected.length || locked}
                onClick={() =>
                  onChange((l) => ({
                    ...l,
                    editor: {
                      ...l.editor,
                      order: [
                        ...selected,
                        ...elementOrder(l).filter(
                          (id) => !selected.includes(id),
                        ),
                      ],
                    },
                  }))
                }
              >
                置底
              </Button>
              <Select
                aria-label="对齐选中要素"
                placeholder="对齐"
                value={null}
                style={{ width: 110 }}
                disabled={!active || locked}
                options={[
                  { value: "left", label: "左对齐" },
                  { value: "top", label: "顶对齐" },
                  { value: "center", label: "水平居中" },
                ]}
                onChange={(value) =>
                  onChange((l) =>
                    selected.reduce(
                      (n, id) =>
                        patchElement(
                          n,
                          id,
                          value === "top"
                            ? { yMm: active!.yMm }
                            : {
                                xMm:
                                  value === "left"
                                    ? active!.xMm
                                    : (l.page.widthMm -
                                        elementBox(l, id).widthMm) /
                                      2,
                              },
                        ),
                      l,
                    ),
                  )
                }
              />
              <Checkbox
                checked={snap}
                onChange={(e) => setSnap(e.target.checked)}
              >
                2 mm 吸附
              </Checkbox>
              <Button
                disabled={selected.length < 3 || locked}
                onClick={() => onChange((l) => distributeElements(l, selected))}
              >
                水平分布
              </Button>
              <Button
                disabled={selected.length < 3 || locked}
                onClick={() =>
                  onChange((l) => distributeElements(l, selected, true))
                }
              >
                垂直分布
              </Button>
            </Space>
          }
        >
          <Button>更多</Button>
        </Popover>
        <Select
          aria-label="画布缩放"
          value={zoom}
          onChange={setZoom}
          options={[50, 75, 100, 125, 150, 200].map((value) => ({
            value,
            label: `${value}%`,
          }))}
        />
      </Space>
      <div className="composition-canvas-workspace">
        <div className="composition-canvas-scroll">
          <div
            ref={page}
            className="composition-editable-paper"
            style={{
              width: `${zoom}%`,
              aspectRatio: `${layout.page.widthMm}/${layout.page.heightMm}`,
              backgroundColor: layout.page.backgroundColor,
            }}
            onPointerDown={() => selectCanvas([])}
          >
            <canvas
              ref={preview}
              role="img"
              aria-label="专题图预览"
              className="composition-canvas-image"
            />
            {order.map((id) => {
              const b = elementBox(current, id);
              if (!b || b.enabled === false) return null;
              const isSelected = selected.includes(id);
              return (
                <div
                  key={id}
                  role="button"
                  tabIndex={0}
                  aria-label={`制图要素：${elementNames[id] ?? b.text ?? "文字"}`}
                  aria-pressed={isSelected}
                  className={`composition-element ${isSelected ? "selected" : ""} ${current.editor.locked.includes(id) ? "locked" : ""}`}
                  style={{
                    left: `${(b.xMm / layout.page.widthMm) * 100}%`,
                    top: `${(b.yMm / layout.page.heightMm) * 100}%`,
                    width: `${(b.widthMm / layout.page.widthMm) * 100}%`,
                    height: `${(b.heightMm / layout.page.heightMm) * 100}%`,
                  }}
                  onPointerDown={(e) => begin(e, id)}
                  onPointerMove={move}
                  onPointerUp={() => end()}
                  onPointerCancel={() => end(true)}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    selectCanvas([id]);
                  }}
                >
                  {isSelected && (
                    <span className="composition-element-name">
                      {elementNames[id] ?? "文字"}
                      {current.editor.locked.includes(id) ? "，已锁定" : ""}
                    </span>
                  )}
                  {isSelected && selected.length === 1 && !locked && (
                    <span
                      role="button"
                      aria-label={
                        id === "legend" ? "等比缩放图例" : "缩放选中要素"
                      }
                      className="composition-resize-handle"
                      onPointerDown={(e) => begin(e, id, true)}
                    />
                  )}
                </div>
              );
            })}
            {(["mapFrame", "overview"] as const).map((id) => {
              const frame = frames[id];
              const box = current[id];
              if (!current[id].enabled || (!frame.pending && !frame.error))
                return null;
              return (
                <div
                  key={id}
                  className="composition-frame-status"
                  role={frame.error ? "alert" : "status"}
                  style={{
                    left: `${(box.xMm / layout.page.widthMm) * 100}%`,
                    top: `${(box.yMm / layout.page.heightMm) * 100}%`,
                    maxWidth: `${(box.widthMm / layout.page.widthMm) * 100}%`,
                  }}
                  onPointerDown={(event) => event.stopPropagation()}
                >
                  <span title={frame.error}>
                    {elementNames[id]}
                    {frame.error ? "预览失败" : "加载中…"}
                  </span>
                  {frame.error && frame.retry && (
                    <Button size="small" type="link" onClick={frame.retry}>
                      重试
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        <aside
          aria-label="要素属性"
          className="composition-selection-properties"
        >
          <CompositionLayerTree
            layout={layout}
            groups={groups}
            selected={selected}
            treeSelection={treeSelection}
            english={english}
            onSelect={selectTree}
            onChange={onChange}
          />
          {active && selected.length === 1 && (
            <fieldset disabled={locked}>
              <legend>
                {layer?.name ?? elementNames[selected[0]!] ?? "文字"}
              </legend>
              {layer && (
                <Button
                  size="small"
                  disabled={!layerExtent || locked}
                  onClick={() => {
                    if (!layerExtent) return;
                    const points: [number, number][] = [];
                    extractCoordinates(layerExtent.coordinates, points);
                    if (!points.length) return;
                    const xs = points.map(([x]) => x);
                    const ys = points.map(([, y]) => y);
                    const bounds: MapBounds = [
                      Math.min(...xs),
                      Math.min(...ys),
                      Math.max(...xs),
                      Math.max(...ys),
                    ];
                    onChange((l) => {
                      const id = treeSelection!.elementId;
                      return {
                        ...l,
                        [id]: {
                          ...(id === "overview" ? l.overview : l.mapFrame),
                          bounds,
                        },
                      };
                    });
                  }}
                >
                  {english ? "Fit to layer extent" : "使用图层范围"}
                </Button>
              )}
              {typeof active.text === "string" && (
                <Field label="内容">
                  <Input.TextArea
                    aria-label="选中要素文字"
                    disabled={locked}
                    rows={2}
                    value={active.text}
                    onChange={(event) =>
                      onChange((l) =>
                        patchElement(l, selected[0]!, {
                          text: event.target.value,
                        }),
                      )
                    }
                  />
                </Field>
              )}
              {(selected[0] === "mapFrame" || selected[0] === "overview") && (
                <Checkbox
                  checked={mapContentMode}
                  onChange={(event) => setMapContentMode(event.target.checked)}
                >
                  拖动时平移地图内容
                </Checkbox>
              )}
              {(selected[0] === "mapFrame" || selected[0] === "overview") && (
                <CompositionSettings
                  section={selected[0]}
                  layout={layout}
                  liveMapBounds={liveMapBounds}
                  onChange={onChange}
                />
              )}
              {selected[0] === "legend" && (
                <CompositionLegendSettings
                  legend={layout.legend}
                  disabled={locked}
                  onChange={(patch) =>
                    onChange((l) => ({
                      ...l,
                      legend: { ...l.legend, ...patch },
                    }))
                  }
                />
              )}
              <details>
                <summary>位置与尺寸</summary>
                <BoxEditor
                  value={active}
                  onChange={(patch) =>
                    !locked &&
                    onChange((l) => patchElement(l, selected[0]!, patch))
                  }
                />
              </details>
            </fieldset>
          )}
          {selected.length === 0 && <small>点击纸面要素查看或编辑属性。</small>}
        </aside>
      </div>
    </div>
  );
}
