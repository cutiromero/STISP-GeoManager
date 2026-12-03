import { App, Button, Dropdown, Modal, Popover, Space, Typography } from "antd";
import { selectedMapBasemap } from "../../map/basemapSnapshot";
import type { Map as MapboxMap, StyleSpecification } from "mapbox-gl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../../api/client";
import { compositionLegendItems } from "../../map-composition/legend";
import {
  compositionFrameStyle,
  compositionLegendGroups,
} from "../../map-composition/layerVisibility";
import {
  constrainCompositionLayout,
  normalizeCompositionLayout,
  pagePixelSize,
  type MapBounds,
  type MapCompositionLayout,
} from "../../map-composition/layout";
import {
  compositionIssues,
  getCompositionMapFrames,
  renderCompositionPng,
} from "../../map-composition/render";
import type {
  LoadedLayerGroup,
  MapComposition,
  WorkspaceSceneSnapshot,
} from "../../types";
import { downloadBlob } from "../../utils/download";
import CompositionCanvas from "./CompositionCanvas";
import { builtinOrder } from "../../map-composition/editing";
import CompositionSettings from "./CompositionSettings";
import CompositionOutputPanel from "./CompositionOutputPanel";

import {
  previewDpi,
  useCompositionMapPreview,
} from "./useCompositionMapPreview";

interface Props {
  open: boolean;
  composition: MapComposition | null;
  map: MapboxMap | null;
  groups: LoadedLayerGroup[];
  workspaceSnapshot: WorkspaceSceneSnapshot;
  fallbackBounds: MapBounds;
  workspaceBounds?: MapBounds;
  sourceText: string;
  accessToken?: string;
  canExport: boolean;
  sourceLoading?: boolean;
  sourceError?: string;
  onRetrySource?: () => void;
  onClose: () => void;
  onSaved: (composition: MapComposition) => void;
}

export default function MapCompositionEditor({
  open,
  composition,
  map,
  groups,
  workspaceSnapshot,
  fallbackBounds,
  workspaceBounds = fallbackBounds,
  sourceText,
  accessToken,
  canExport,
  sourceLoading = false,
  sourceError,
  onRetrySource,
  onClose,
  onSaved,
}: Props) {
  const { message } = App.useApp();
  const { i18n } = useTranslation();
  const english =
    i18n.resolvedLanguage?.toLowerCase().startsWith("en") ?? false;
  const [layout, setLayout] = useState<MapCompositionLayout>(() =>
    normalizeCompositionLayout(
      composition?.layout ?? {},
      composition?.name ?? (english ? "Thematic map" : "专题图"),
      fallbackBounds,
      sourceText,
    ),
  );
  const [showOutput, setShowOutput] = useState(false);
  const [styleRevision, setStyleRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [format, setFormat] = useState<"png" | "jpg" | "pdf">("pdf");
  const [versionNote, setVersionNote] = useState("");
  const initializedCompositionId = useRef<number | null>(
    composition?.id ?? null,
  );
  const layoutRef = useRef(layout);
  const savedLayout = useRef(JSON.stringify(layout));
  const expectedUpdatedAt = useRef(composition?.updatedAt ?? "");
  const [autoSave, setAutoSave] = useState(true);
  const [saveState, setSaveState] = useState("");
  const history = useRef<MapCompositionLayout[]>([]);
  const future = useRef<MapCompositionLayout[]>([]);
  const [, setHistoryTick] = useState(0);
  const { basemapVisible: mainBasemap, layerVisibility: mainVisibility } =
    layout.mapFrame;
  const {
    basemapVisible: overviewBasemap,
    layerVisibility: overviewVisibility,
  } = layout.overview;
  const legendItems = useMemo(
    () =>
      compositionLegendItems(compositionLegendGroups(groups, mainVisibility)),
    [groups, mainVisibility],
  );
  const issues = useMemo(
    () => compositionIssues(layout, legendItems, english),
    [english, layout, legendItems],
  );
  const hasErrors = issues.some((issue) => issue.level === "error");
  const pixels = pagePixelSize(layout);
  const mapSourceReady = Boolean(map && !sourceLoading && !sourceError);
  const snapshotBasemap = useMemo(
    () =>
      normalizeCompositionLayout(
        { basemapId: workspaceSnapshot.basemapId },
        "",
        fallbackBounds,
      ).basemapId,
    [workspaceSnapshot.basemapId, fallbackBounds],
  );
  const topicBasemap = layout.basemapId ?? snapshotBasemap;
  const previewLayout =
    topicBasemap && !layout.basemapId
      ? { ...layout, basemapId: topicBasemap }
      : layout;
  const previewRevision = useMemo(
    () => ({ id: composition?.id, groups, styleRevision }),
    [composition?.id, groups, styleRevision],
  );
  const { mapFrame, overview } = getCompositionMapFrames(
    previewLayout,
    previewDpi,
  );
  const mainStyle = useCallback(
    (style: StyleSpecification) =>
      compositionFrameStyle(style, mainBasemap, mainVisibility),
    [mainBasemap, mainVisibility],
  );
  const overviewStyle = useCallback(
    (style: StyleSpecification) =>
      compositionFrameStyle(style, overviewBasemap, overviewVisibility),
    [overviewBasemap, overviewVisibility],
  );
  const basemapId =
    topicBasemap ??
    (mainBasemap || (layout.overview.enabled && overviewBasemap)
      ? selectedMapBasemap(map)
      : undefined);
  const frameOptions = {
    map,
    basemapId,
    accessToken,
    revision: previewRevision,
    sourcePrepared: true,
  };
  const mainPreview = useCompositionMapPreview({
    ...frameOptions,
    frame: mapFrame,
    active: open && mapSourceReady && layout.mapFrame.enabled,
    styleTransform: mainStyle,
  });
  const overviewPreview = useCompositionMapPreview({
    ...frameOptions,
    frame: overview,
    active: open && mapSourceReady,
    styleTransform: overviewStyle,
  });

  useEffect(() => {
    if (!composition) {
      initializedCompositionId.current = null;
      return;
    }
    if (initializedCompositionId.current === composition.id) return;
    initializedCompositionId.current = composition.id;
    expectedUpdatedAt.current = composition.updatedAt;
    setAutoSave(true);
    setSaveState("");
    setShowOutput(false);
    const nextLayout = normalizeCompositionLayout(
      composition.layout,
      composition.name,
      fallbackBounds,
      sourceText,
    );
    layoutRef.current = nextLayout;
    setLayout(nextLayout);
    savedLayout.current = JSON.stringify(nextLayout);
    history.current = [];
    future.current = [];
    setHistoryTick((t) => t + 1);
    setVersionNote("");
  }, [composition, fallbackBounds, sourceText]);

  useEffect(() => {
    if (!map || !open) return;
    const onStyleLoad = () => setStyleRevision((revision) => revision + 1);
    map.on("style.load", onStyleLoad);
    return () => {
      map.off("style.load", onStyleLoad);
    };
  }, [map, open]);

  const updateLayout = useCallback(
    (update: (current: MapCompositionLayout) => MapCompositionLayout) => {
      let candidate = update(layoutRef.current);
      for (const id of layoutRef.current.editor.locked) {
        if (!candidate.editor.locked.includes(id)) continue;
        if (builtinOrder.includes(id))
          candidate = { ...candidate, [id]: layoutRef.current[id] };
        else
          candidate = {
            ...candidate,
            extraTexts: candidate.extraTexts.map((t) =>
              t.id === id
                ? (layoutRef.current.extraTexts.find((old) => old.id === id) ??
                  t)
                : t,
            ),
          };
      }
      const next = constrainCompositionLayout(candidate);
      if (JSON.stringify(next) === JSON.stringify(layoutRef.current)) return;
      history.current = [...history.current.slice(-49), layoutRef.current];
      future.current = [];
      setHistoryTick((t) => t + 1);
      layoutRef.current = next;
      setLayout(next);
    },
    [],
  );

  function undo() {
    const previous = history.current.pop();
    if (!previous) return;
    future.current.push(layoutRef.current);
    layoutRef.current = previous;
    setLayout(previous);
    setHistoryTick((t) => t + 1);
  }
  function redo() {
    const next = future.current.pop();
    if (!next) return;
    history.current.push(layoutRef.current);
    layoutRef.current = next;
    setLayout(next);
    setHistoryTick((t) => t + 1);
  }
  function closeEditor() {
    if (savedLayout.current === JSON.stringify(layoutRef.current)) {
      onClose();
      return;
    }
    Modal.confirm({
      title: "保存制图草稿后关闭？",
      content: "当前有未保存的版式修改。",
      okText: "保存并关闭",
      cancelText: "继续编辑",
      onOk: async () => {
        const result = await saveDraft();
        if (result) onClose();
        else throw new Error("保存失败");
      },
    });
  }
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (open && savedLayout.current !== JSON.stringify(layoutRef.current))
        event.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [open]);

  useEffect(() => {
    if (!open || !composition || saving || exporting) return;
    if (savedLayout.current === JSON.stringify(layout)) return;
    setSaveState((state) => (state === "error" ? state : "dirty"));
    if (!autoSave) return;
    const timer = window.setTimeout(() => {
      void saveDraft(true);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [layout, open, composition?.id, autoSave, saving, exporting]);

  async function saveDraft(silent = false) {
    if (!composition) return null;
    setSaving(true);
    try {
      const result = await api.updateMapComposition(composition.id, {
        action: "update",
        layout: {
          ...layout,
          basemapId: topicBasemap ?? selectedMapBasemap(map),
        },
        expectedUpdatedAt: expectedUpdatedAt.current,
      });
      if ("id" in result) {
        savedLayout.current = JSON.stringify(layout);
        expectedUpdatedAt.current = result.updatedAt;
        setSaveState("");
        onSaved(result);
        if (!silent)
          message.success(english ? "Map draft saved" : "出图草稿已保存");
        return result;
      }
      return null;
    } catch (error) {
      setAutoSave(false);
      setSaveState("error");
      message.error(
        error instanceof Error
          ? error.message
          : english
            ? "Failed to save map draft"
            : "出图草稿保存失败",
      );
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function generateVersion() {
    if (!composition || !map || !mapSourceReady || hasErrors || saving) {
      if (hasErrors)
        message.warning(
          english
            ? "Resolve the output-check errors first"
            : "请先处理出图检查中的错误",
        );
      return;
    }
    const outputLayout = {
      ...layout,
      basemapId: topicBasemap ?? selectedMapBasemap(map),
    };
    setExporting(true);
    try {
      const saved = await api.updateMapComposition(composition.id, {
        action: "update",
        layout: outputLayout,
        expectedUpdatedAt: expectedUpdatedAt.current,
      });
      if ("id" in saved) {
        expectedUpdatedAt.current = saved.updatedAt;
        savedLayout.current = JSON.stringify(layout);
      }
      const exportUpdatedAt =
        "id" in saved ? saved.updatedAt : expectedUpdatedAt.current;
      const master = await renderCompositionPng(
        map,
        outputLayout,
        legendItems,
        accessToken,
        { sourcePrepared: true },
      );
      const version = await api.createMapCompositionVersion(
        composition.id,
        master,
        {
          format,
          dpi: layout.page.dpi,
          widthPx: pixels.width,
          heightPx: pixels.height,
          note: versionNote.trim(),
          workspaceSnapshot: {
            ...workspaceSnapshot,
            basemapId: topicBasemap ?? selectedMapBasemap(map),
          },
          expectedUpdatedAt: exportUpdatedAt,
        },
      );
      const result = await api.downloadMapCompositionVersion(
        composition.id,
        version.versionNumber,
      );
      downloadBlob(result.blob, result.filename);
      const refreshed = await api.mapComposition(composition.id);
      expectedUpdatedAt.current = refreshed.updatedAt;
      onSaved(refreshed);
      setSaveState("");
      setShowOutput(false);
      message.success(
        english
          ? `Thematic result V${version.versionNumber} generated and downloaded`
          : `专题成果 V${version.versionNumber} 已生成并下载`,
      );
    } catch (error) {
      message.error(
        error instanceof Error
          ? error.message
          : english
            ? "Failed to generate thematic result"
            : "专题成果生成失败",
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <Modal
      className="map-composition-editor-modal"
      title={
        composition
          ? english
            ? `Thematic mapping: ${composition.name}`
            : `专题制图：${composition.name}`
          : english
            ? "Thematic mapping"
            : "专题制图"
      }
      open={open}
      width="calc(100vw - 24px)"
      style={{ top: 12 }}
      footer={null}
      destroyOnHidden
      onCancel={closeEditor}
    >
      <div className="map-composition-editor">
        <div className="composition-preview-toolbar">
          <Popover
            trigger="click"
            content={
              <div className="composition-page-settings">
                <CompositionSettings
                  section="page"
                  layout={layout}
                  liveMapBounds={workspaceBounds}
                  onChange={updateLayout}
                />
              </div>
            }
          >
            <Button>{english ? "Page setup" : "页面设置"}</Button>
          </Popover>
          <Typography.Text className="composition-paper-label" type="secondary">
            {layout.page.preset}{" "}
            {layout.page.orientation === "landscape"
              ? english
                ? "Landscape"
                : "横向"
              : english
                ? "Portrait"
                : "纵向"}
          </Typography.Text>
          <Space size={6} wrap>
            <Typography.Text type="secondary" role="status">
              {saving
                ? english
                  ? "Saving…"
                  : "正在保存…"
                : saveState === "error"
                  ? english
                    ? "Save failed. Draft retained here."
                    : "保存失败，草稿仍在当前页面"
                  : saveState === "dirty"
                    ? english
                      ? "Unsaved"
                      : "未保存"
                    : english
                      ? "Draft saved"
                      : "草稿已保存"}
            </Typography.Text>
            <Dropdown
              trigger={["click"]}
              menu={{
                items: [
                  {
                    key: "autosave",
                    label: autoSave
                      ? english
                        ? "Turn off autosave"
                        : "关闭自动保存"
                      : english
                        ? "Turn on autosave"
                        : "开启自动保存",
                  },
                ],
                onClick: () => setAutoSave((enabled) => !enabled),
              }}
            >
              <Button size="small" loading={saving} disabled={exporting}>
                {english ? "Draft options" : "保存选项"}
              </Button>
            </Dropdown>
            <Button
              size="small"
              loading={saving}
              disabled={exporting}
              onClick={() => void saveDraft()}
            >
              {english ? "Save draft" : "保存草稿"}
            </Button>
            <Button type="primary" onClick={() => setShowOutput(true)}>
              {english ? "Output" : "出图"}
            </Button>
          </Space>
        </div>
        <CompositionCanvas
          layout={layout}
          frames={{
            mapFrame: sourceError
              ? { pending: false, error: sourceError, retry: onRetrySource }
              : sourceLoading
                ? { pending: true }
                : mainPreview,
            overview: sourceError
              ? { pending: false, error: sourceError, retry: onRetrySource }
              : sourceLoading
                ? { pending: true }
                : overviewPreview,
          }}
          legendItems={legendItems}
          groups={groups}
          liveMapBounds={workspaceBounds}
          onChange={updateLayout}
          onUndo={undo}
          onRedo={redo}
          canUndo={history.current.length > 0}
          canRedo={future.current.length > 0}
        />
        <Modal
          title={english ? "Output thematic map" : "专题出图"}
          aria-label={english ? "Output thematic map" : "专题出图"}
          open={showOutput}
          footer={null}
          destroyOnHidden
          closable={!exporting}
          mask={{ closable: !exporting }}
          keyboard={!exporting}
          onCancel={() => setShowOutput(false)}
        >
          <CompositionOutputPanel
            issues={issues}
            format={format}
            note={versionNote}
            dpi={layout.page.dpi}
            widthPx={pixels.width}
            heightPx={pixels.height}
            canExport={canExport}
            exporting={exporting}
            disabled={hasErrors || !mapSourceReady || saving}
            waitingForSource={!mapSourceReady}
            onFormatChange={setFormat}
            onDpiChange={(dpi) =>
              updateLayout((current) => ({
                ...current,
                page: { ...current.page, dpi },
              }))
            }
            onNoteChange={setVersionNote}
            onGenerate={() => void generateVersion()}
          />
        </Modal>
      </div>
    </Modal>
  );
}
