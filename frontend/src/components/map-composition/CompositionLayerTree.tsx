import {
  AppstoreOutlined,
  BorderOuterOutlined,
  CompassOutlined,
  FileTextOutlined,
  GlobalOutlined,
  PictureOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import { Tree, type TreeDataNode } from "antd";
import type { Key } from "react";
import { useId } from "react";
import {
  elementBox,
  elementOrder,
  patchElement,
} from "../../map-composition/editing";
import { compositionLayerVisible } from "../../map-composition/layerVisibility";
import type { MapCompositionLayout } from "../../map-composition/layout";
import type { LoadedLayer, LoadedLayerGroup } from "../../types";
import "./composition-layer-tree.css";

type FrameId = "mapFrame" | "overview";
type TreeSelection = { key: string; elementId: string; layerId?: string };
type Props = {
  layout: MapCompositionLayout;
  groups: LoadedLayerGroup[];
  selected: string[];
  treeSelection?: TreeSelection;
  english: boolean;
  onSelect: (selection: TreeSelection, extend: boolean) => void;
  onChange: (
    update: (layout: MapCompositionLayout) => MapCompositionLayout,
  ) => void;
};

const labels: Record<string, [string, string]> = {
  mapFrame: ["主地图", "Main map"],
  overview: ["鹰眼图", "Overview map"],
  title: ["标题", "Title"],
  subtitle: ["副标题", "Subtitle"],
  legend: ["图例", "Legend"],
  source: ["数据来源", "Sources"],
  note: ["制图说明", "Map notes"],
  northArrow: ["指北针", "North arrow"],
  scaleBar: ["比例尺", "Scale bar"],
};
const icons: Record<string, TreeDataNode["icon"]> = {
  mapFrame: <PictureOutlined />,
  overview: <PictureOutlined />,
  northArrow: <CompassOutlined />,
  legend: <UnorderedListOutlined />,
  scaleBar: <BorderOuterOutlined />,
};

export default function CompositionLayerTree({
  layout,
  groups,
  selected,
  treeSelection,
  english,
  onSelect,
  onChange,
}: Props) {
  const headingId = useId();
  const checked: Key[] = [];
  const halfChecked: Key[] = [];
  const entries = new Map<
    Key,
    TreeSelection & {
      update: (
        layout: MapCompositionLayout,
        visible: boolean,
      ) => MapCompositionLayout;
    }
  >();
  const ui = (zh: string, en: string) => (english ? en : zh);
  const nameFor = (id: string) =>
    labels[id]?.[english ? 1 : 0] ||
    elementBox(layout, id)?.text?.trim() ||
    ui("文字", "Text");

  function node(
    key: string,
    title: string,
    elementId: string,
    icon: TreeDataNode["icon"],
    shown: boolean | "mixed",
    update: (
      layout: MapCompositionLayout,
      visible: boolean,
    ) => MapCompositionLayout,
    options: { layer?: LoadedLayer; children?: TreeDataNode[] } = {},
  ): TreeDataNode {
    if (shown === "mixed") halfChecked.push(key);
    else if (shown) checked.push(key);
    entries.set(key, { key, elementId, layerId: options.layer?.id, update });
    return {
      key,
      title,
      icon,
      children: options.children,
      disableCheckbox: layout.editor.locked.includes(elementId),
    };
  }

  function frameNodes(id: FrameId) {
    const frame = layout[id];
    function updateLayers(layerIds: string[]) {
      return (current: MapCompositionLayout, visible: boolean) => ({
        ...current,
        [id]: {
          ...current[id],
          layerVisibility: {
            ...current[id].layerVisibility,
            ...Object.fromEntries(
              layerIds.map((layerId) => [layerId, visible]),
            ),
          },
        },
      });
    }
    const dataNodes = groups.flatMap((group) => {
      const layers = group.children.map((layer) => ({
        layer,
        visible: compositionLayerVisible(
          frame.layerVisibility,
          layer.id,
          group.visible && layer.visible,
        ),
      }));
      const children = layers.map(({ layer, visible }) =>
        node(
          `${id}:layer:${layer.id}`,
          layer.name,
          id,
          <PictureOutlined />,
          visible,
          updateLayers([layer.id]),
          { layer },
        ),
      );
      if (
        !children.length ||
        (children.length === 1 && group.name === group.children[0]?.name)
      )
        return children;
      return [
        node(
          `${id}:group:${group.id}`,
          group.name,
          id,
          <AppstoreOutlined />,
          layers.every(({ visible }) => visible) ||
            (layers.some(({ visible }) => visible) && "mixed"),
          updateLayers(layers.map(({ layer }) => layer.id)),
          { children },
        ),
      ];
    });
    return [
      ...dataNodes,
      ...(id === "mapFrame"
        ? [
            node(
              "mapFrame:grid",
              ui("格网", "Grid"),
              id,
              <BorderOuterOutlined />,
              layout.grid.enabled,
              (current, enabled) => ({
                ...current,
                grid: { ...current.grid, enabled },
              }),
            ),
          ]
        : []),
      node(
        `${id}:basemap`,
        ui("底图", "Basemap"),
        id,
        <GlobalOutlined />,
        frame.basemapVisible,
        (current, basemapVisible) => ({
          ...current,
          [id]: { ...current[id], basemapVisible },
        }),
      ),
    ];
  }

  const paperElements = elementOrder(layout)
    .reverse()
    .filter((id) => id !== "mapFrame" && id !== "overview");
  const treeData = ["mapFrame", "overview", ...paperElements].map((id) =>
    node(
      id,
      nameFor(id),
      id,
      icons[id] ?? <FileTextOutlined />,
      elementBox(layout, id).enabled !== false,
      (current, enabled) => patchElement(current, id, { enabled }),
      {
        children:
          id === "mapFrame" || id === "overview" ? frameNodes(id) : undefined,
      },
    ),
  );
  return (
    <section aria-labelledby={headingId} className="composition-layer-tree">
      <h3 id={headingId}>{ui("图层树", "Layer tree")}</h3>
      <Tree
        aria-label={ui("制图图层", "Map composition layers")}
        blockNode
        checkable
        checkStrictly
        showIcon
        multiple
        defaultExpandedKeys={["mapFrame"]}
        treeData={treeData}
        checkedKeys={{ checked, halfChecked }}
        selectedKeys={treeSelection ? [treeSelection.key] : selected}
        onSelect={(_, info) => {
          const entry = entries.get(info.node.key);
          if (!entry) return;
          const { key, elementId, layerId } = entry;
          onSelect({ key, elementId, layerId }, info.nativeEvent.shiftKey);
        }}
        onCheck={(_, info) => {
          const entry = entries.get(info.node.key);
          if (entry) onChange((current) => entry.update(current, info.checked));
        }}
      />
    </section>
  );
}

export type { TreeSelection };
