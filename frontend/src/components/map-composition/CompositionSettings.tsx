import { Button, InputNumber, Select, Space, Switch } from "antd";
import { useTranslation } from "react-i18next";
import {
  panMapBounds,
  suggestedGeographicGridInterval,
  suggestedProjectedGridInterval,
  zoomMapBounds,
  type MapBounds,
  type MapCompositionLayout,
} from "../../map-composition/layout";
import {
  applyPaperPreset,
  restoreStandardCompositionLayout,
} from "../../map-composition/layoutPaper";
import { BoundsEditor, Field } from "./CompositionFieldEditors";

interface Props {
  section: "page" | "mapFrame" | "overview";
  layout: MapCompositionLayout;
  liveMapBounds: MapBounds;
  onChange: (
    update: (current: MapCompositionLayout) => MapCompositionLayout,
  ) => void;
}

export default function CompositionSettings({
  section,
  layout,
  liveMapBounds,
  onChange,
}: Props) {
  const { i18n } = useTranslation();
  const english =
    i18n.resolvedLanguage?.toLowerCase().startsWith("en") ?? false;
  function patchPage(values: Partial<MapCompositionLayout["page"]>) {
    onChange((current) => ({
      ...current,
      page: { ...current.page, ...values },
    }));
  }
  function patchElement<Key extends keyof MapCompositionLayout>(
    key: Key,
    values: Partial<MapCompositionLayout[Key]>,
  ) {
    onChange((currentLayout) => {
      const current = currentLayout[key] as Record<string, unknown>;
      return {
        ...currentLayout,
        [key]: { ...current, ...values },
      };
    });
  }
  const frameId = section === "overview" ? "overview" : "mapFrame";
  function updateMapBounds(update: (bounds: MapBounds) => MapBounds) {
    onChange((current) => ({
      ...current,
      [frameId]: {
        ...current[frameId],
        bounds: update(current[frameId].bounds),
      },
    }));
  }

  if (section === "page")
    return (
      <div className="composition-field-grid">
        <Field label={english ? "Paper" : "纸张"}>
          <Select
            value={layout.page.preset}
            options={[
              { label: "A4", value: "A4" },
              { label: "A3", value: "A3" },
            ]}
            onChange={(preset) =>
              onChange((current) =>
                applyPaperPreset(current, preset, current.page.orientation),
              )
            }
          />
        </Field>
        <Field label={english ? "Orientation" : "方向"}>
          <Select
            value={layout.page.orientation}
            options={[
              {
                label: english ? "Landscape" : "横向",
                value: "landscape",
              },
              { label: english ? "Portrait" : "纵向", value: "portrait" },
            ]}
            onChange={(orientation) =>
              onChange((current) =>
                applyPaperPreset(current, current.page.preset, orientation),
              )
            }
          />
        </Field>
        <Field label={english ? "Background" : "背景"}>
          <input
            type="color"
            value={layout.page.backgroundColor}
            onChange={(event) =>
              patchPage({ backgroundColor: event.target.value })
            }
          />
        </Field>
        <div className="composition-standard-layout-action">
          <Button
            block
            onClick={() =>
              onChange((current) => restoreStandardCompositionLayout(current))
            }
          >
            {english ? "Restore standard layout" : "恢复标准版式"}
          </Button>
          <small>
            {english
              ? "Keep the title, map extent, and notes; rearrange all elements on a white page."
              : "保留标题、地图范围和说明内容，重新整理全部要素并恢复白色纸张。"}
          </small>
        </div>
      </div>
    );
  return (
    <>
      <div className="composition-map-range-actions">
        <Button
          size="small"
          onClick={() => patchElement(frameId, { bounds: [...liveMapBounds] })}
        >
          {english ? "Use current workspace extent" : "使用当前工作台范围"}
        </Button>
        <Space.Compact block>
          <Button
            size="small"
            aria-label={english ? "Pan map extent left" : "地图范围向左平移"}
            onClick={() =>
              updateMapBounds((bounds) => panMapBounds(bounds, -0.12, 0))
            }
          >
            {english ? "Left" : "左移"}
          </Button>
          <Button
            size="small"
            aria-label={english ? "Pan map extent right" : "地图范围向右平移"}
            onClick={() =>
              updateMapBounds((bounds) => panMapBounds(bounds, 0.12, 0))
            }
          >
            {english ? "Right" : "右移"}
          </Button>
          <Button
            size="small"
            aria-label={english ? "Pan map extent up" : "地图范围向上平移"}
            onClick={() =>
              updateMapBounds((bounds) => panMapBounds(bounds, 0, 0.12))
            }
          >
            {english ? "Up" : "上移"}
          </Button>
          <Button
            size="small"
            aria-label={english ? "Pan map extent down" : "地图范围向下平移"}
            onClick={() =>
              updateMapBounds((bounds) => panMapBounds(bounds, 0, -0.12))
            }
          >
            {english ? "Down" : "下移"}
          </Button>
          <Button
            size="small"
            aria-label={english ? "Zoom in map extent" : "放大地图范围"}
            onClick={() =>
              updateMapBounds((bounds) => zoomMapBounds(bounds, 0.8))
            }
          >
            {english ? "Zoom in" : "放大"}
          </Button>
          <Button
            size="small"
            aria-label={english ? "Zoom out map extent" : "缩小地图范围"}
            onClick={() =>
              updateMapBounds((bounds) => zoomMapBounds(bounds, 1.25))
            }
          >
            {english ? "Zoom out" : "缩小"}
          </Button>
        </Space.Compact>
      </div>
      <details>
        <summary>{english ? "Coordinates" : "地图坐标"}</summary>
        <BoundsEditor
          value={layout[frameId].bounds}
          onChange={(bounds) => patchElement(frameId, { bounds })}
        />
      </details>
      {section === "mapFrame" && (
        <div className="composition-field-grid">
          <Field label={english ? "Grid" : "格网"}>
            <Switch
              checked={layout.grid.enabled}
              onChange={(enabled) => patchElement("grid", { enabled })}
            />
          </Field>
          <Field label={english ? "Type" : "类型"}>
            <Select
              disabled={!layout.grid.enabled}
              value={layout.grid.type}
              options={[
                {
                  label: english ? "Geographic graticule" : "经纬网",
                  value: "geographic",
                },
                {
                  label: english
                    ? "Web Mercator projected grid"
                    : "Web Mercator 投影格网",
                  value: "projected",
                },
              ]}
              onChange={(type) =>
                onChange((current) => ({
                  ...current,
                  grid: {
                    ...current.grid,
                    type,
                    interval:
                      type === "projected"
                        ? suggestedProjectedGridInterval(
                            current.mapFrame.bounds,
                          )
                        : suggestedGeographicGridInterval(
                            current.mapFrame.bounds,
                          ),
                  },
                }))
              }
            />
          </Field>
          <Field
            label={
              layout.grid.type === "projected"
                ? english
                  ? "Interval (meters)"
                  : "间隔（米）"
                : english
                  ? "Interval (degrees)"
                  : "间隔（度）"
            }
          >
            <InputNumber
              disabled={!layout.grid.enabled}
              min={layout.grid.type === "projected" ? 10 : 0.0001}
              step={layout.grid.type === "projected" ? 100 : 0.001}
              value={layout.grid.interval}
              onChange={(interval) =>
                typeof interval === "number" &&
                patchElement("grid", { interval })
              }
            />
          </Field>
          <Field label={english ? "Grid display" : "格网样式"}>
            <Select
              aria-label={english ? "Grid display" : "格网样式"}
              disabled={!layout.grid.enabled}
              value={layout.grid.presentation}
              options={[
                { label: english ? "Grid lines" : "网线", value: "lines" },
                {
                  label: english ? "Border ticks" : "边框刻度",
                  value: "ticks",
                },
              ]}
              onChange={(presentation) =>
                patchElement("grid", { presentation })
              }
            />
          </Field>
        </div>
      )}
    </>
  );
}
