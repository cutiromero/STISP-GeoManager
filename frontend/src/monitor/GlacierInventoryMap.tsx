import { Button } from "antd";
import mapboxgl, {
  type ExpressionSpecification,
  type GeoJSONSource,
  type LngLatBoundsLike,
} from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useEffect, useRef, useState } from "react";
import { requestJson } from "../api/client";
import type {
  GlacierInventoryOutlines,
  GlacierInventoryRegion,
} from "../api/generated/types.gen";
import { useAppContext } from "../contexts/AppContext";
import {
  applyChineseBasemapLanguage,
  createBasemapStyle,
} from "../map/basemapStyle";
import { projectTransformRequest } from "../projects/session";

export const evidenceColors = [
  "#79cce5",
  "#b2d98f",
  "#ffd17c",
  "#f18b74",
] as const;
export type GlacierProperties = {
  rgi_id: string;
  glac_name: string | null;
  area_km2: number | null;
  src_date: string | null;
  surge_type: number;
};

const sourceId = "rgi-outline";
const fillId = "rgi-outline-fill";
const lineId = "rgi-outline-line";
const selectedLineId = "rgi-outline-selected";
const colorExpression: ExpressionSpecification = [
  "match",
  ["get", "surge_type"],
  0,
  evidenceColors[0],
  1,
  evidenceColors[1],
  2,
  evidenceColors[2],
  3,
  evidenceColors[3],
  "#d7e9ee",
];
const globalBounds: LngLatBoundsLike = [-179, -78, 179, 83];
// Navigation anchors are rounded centroids of the largest registered glacier in each RGI region.
const regionAnchors: Record<string, [number, number]> = {
  "01": [-140.26, 60.16],
  "02": [-126.05, 51.49],
  "03": [-80.32, 78.09],
  "04": [-66.42, 67.29],
  "05": [-15.53, 81.15],
  "06": [-17.12, 64.3],
  "07": [24.32, 79.59],
  "08": [14.13, 66.56],
  "09": [60.08, 75.34],
  "10": [160.48, 56.02],
  "11": [7.97, 46.48],
  "12": [43.05, 43.05],
  "13": [72.23, 38.79],
  "14": [77.29, 35.42],
  "15": [96.7, 29.34],
  "16": [-77.58, -8.87],
  "17": [-73.54, -49.29],
  "18": [170.17, -43.59],
  "19": [-100.64, -72.23],
};
const emptyOutlines = { type: "FeatureCollection" as const, features: [] };

export function glacierRegionName(region: GlacierInventoryRegion) {
  return region.name
    .replace(/^RGI 7\.0 · \d{2} /, "")
    .replace(/ · 冰川轮廓$/, "");
}

function regionAnchor(region: GlacierInventoryRegion): [number, number] {
  return regionAnchors[region.code] ?? [0, 0];
}

function viewport(map: mapboxgl.Map) {
  const bounds = map.getBounds();
  if (!bounds) return undefined;
  const left = bounds.getWest();
  const width = bounds.getEast() - left;
  const south = Math.max(-90, bounds.getSouth());
  const north = Math.min(90, bounds.getNorth());
  if (width <= 0 || width > 16 || north <= south || north - south > 10)
    return undefined;
  const west = ((((left + 180) % 360) + 360) % 360) - 180;
  return [west, south, west + width, north].join(",");
}

function addOutlineLayers(map: mapboxgl.Map) {
  map.addSource(sourceId, { type: "geojson", data: emptyOutlines });
  map.addLayer({
    id: fillId,
    type: "fill",
    source: sourceId,
    paint: { "fill-color": colorExpression, "fill-opacity": 0.52 },
  });
  map.addLayer({
    id: lineId,
    type: "line",
    source: sourceId,
    paint: { "line-color": colorExpression, "line-width": 1.35 },
  });
  map.addLayer({
    id: selectedLineId,
    type: "line",
    source: sourceId,
    filter: ["==", ["get", "rgi_id"], ""],
    paint: { "line-color": "#ffffff", "line-width": 2.5 },
  });
}

export default function GlacierInventoryMap({
  regions,
  region,
  surge,
  animated,
  camera,
  onRegion,
  onOutline,
  selectedId,
}: {
  regions: GlacierInventoryRegion[];
  region?: GlacierInventoryRegion;
  surge?: number;
  animated: boolean;
  camera: { view: string; revision: number };
  onRegion: (id: number) => void;
  onOutline: (properties: GlacierProperties) => void;
  selectedId?: string;
}) {
  const { bootstrap } = useAppContext();
  const config = bootstrap.map;
  const host = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<mapboxgl.Map>();
  const [mapError, setMapError] = useState(false);
  const [bbox, setBbox] = useState<string>();
  const [result, setResult] = useState<GlacierInventoryOutlines>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [mapRevision, setMapRevision] = useState(0);
  const selection = useRef(onOutline);
  selection.current = onOutline;
  const motion = useRef(animated);
  motion.current = animated;

  useEffect(() => {
    if (!host.current) return;
    let instance: mapboxgl.Map;
    setMap(undefined);
    setMapError(false);
    try {
      instance = new mapboxgl.Map({
        container: host.current,
        accessToken: config.mapboxAccessToken,
        style: createBasemapStyle(config),
        projection: "equalEarth",
        center: [0, 20],
        zoom: 0,
        minZoom: 0,
        maxZoom: 20,
        dragRotate: false,
        pitchWithRotate: false,
        transformRequest: projectTransformRequest,
      });
    } catch {
      setMapError(true);
      return;
    }
    instance.addControl(
      new mapboxgl.NavigationControl({ showCompass: false }),
      "bottom-right",
    );
    instance.touchZoomRotate.disableRotation();
    const loaded = () => {
      applyChineseBasemapLanguage(instance);
      for (const layer of instance.getStyle().layers ?? []) {
        if (layer.type === "background")
          instance.setPaintProperty(layer.id, "background-color", "#081522");
        if (layer.type === "raster") {
          instance.setPaintProperty(layer.id, "raster-saturation", -0.65);
          instance.setPaintProperty(layer.id, "raster-brightness-max", 0.66);
        }
      }
      addOutlineLayers(instance);
      instance.on("click", fillId, (event) => {
        const feature = event.features?.[0] as
          | { properties?: GlacierProperties }
          | undefined;
        const properties = feature?.properties;
        if (properties?.rgi_id) selection.current(properties);
      });
      instance.on("mouseenter", fillId, () => {
        instance.getCanvas().style.cursor = "pointer";
      });
      instance.on("mouseleave", fillId, () => {
        instance.getCanvas().style.cursor = "";
      });
      setMapError(false);
      setMap(instance);
    };
    const styleError = () => {
      if (!instance.getSource(sourceId)) setMapError(true);
    };
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(host.current);
    instance.once("style.load", loaded);
    instance.on("error", styleError);
    return () => {
      observer.disconnect();
      instance.remove();
    };
  }, [config, mapRevision]);

  useEffect(() => {
    if (!map || region) return;
    const markers = regions.flatMap((item) => {
      const count =
        surge === undefined
          ? item.outlineCount
          : (item.evidenceCounts[surge] ?? 0);
      if (count === 0) return [];
      const element = document.createElement("button");
      element.type = "button";
      element.setAttribute("role", "button");
      element.className = "glacier-region-marker";
      element.textContent = item.code;
      const label = `${glacierRegionName(item)} · ${count.toLocaleString("zh-CN")} 条`;
      element.title = label;
      element.setAttribute("aria-label", label);
      element.style.setProperty(
        "--marker-color",
        (surge === undefined ? undefined : evidenceColors[surge]) ?? "#8bd6f2",
      );
      element.addEventListener("click", () => onRegion(item.resourceId));
      return [
        new mapboxgl.Marker({ element })
          .setLngLat(regionAnchor(item))
          .addTo(map),
      ];
    });
    return () => markers.forEach((marker) => marker.remove());
  }, [map, region, regions, surge, onRegion]);

  useEffect(() => {
    if (!map) return;
    setBbox(undefined);
    const duration = motion.current ? 700 : 0;
    map.setProjection(region ? "mercator" : "equalEarth");
    const update = () => setBbox(region ? viewport(map) : undefined);
    map.on("moveend", update);
    if (!region) {
      map.fitBounds(globalBounds, {
        padding: { top: 64, right: 32, bottom: 44, left: 32 },
        duration: 0,
      });
    } else {
      if (camera.view === "region" && region.bounds.length === 4) {
        map.fitBounds(region.bounds as [number, number, number, number], {
          padding: 55,
          maxZoom: 12,
          duration,
        });
      } else {
        map.flyTo({ center: regionAnchor(region), zoom: 8, duration });
      }
    }
    if (!map.isMoving()) update();
    return () => {
      map.off("moveend", update);
    };
  }, [map, region, camera]);

  useEffect(() => {
    setResult(undefined);
    setError("");
    if (!bbox || !region) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ bbox });
    if (surge !== undefined) params.set("surgeType", String(surge));
    const timer = window.setTimeout(() => {
      void requestJson<GlacierInventoryOutlines>(
        `/api/ecology/monitoring/glacier-inventory/${region.resourceId}/outlines/?${params}`,
        { signal: controller.signal },
      ).then(
        (value) => {
          if (!controller.signal.aborted) setResult(value);
        },
        (failure: unknown) => {
          if (!controller.signal.aborted)
            setError(
              failure instanceof Error ? failure.message : "轮廓加载失败",
            );
        },
      );
    }, 150);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [region, bbox, surge, revision]);

  useEffect(() => {
    const source = map?.getSource<GeoJSONSource>(sourceId);
    source?.setData(
      result
        ? (result.outlines as Parameters<GeoJSONSource["setData"]>[0])
        : emptyOutlines,
    );
  }, [map, result]);

  useEffect(() => {
    map?.setFilter(selectedLineId, ["==", ["get", "rgi_id"], selectedId ?? ""]);
  }, [map, selectedId]);

  return (
    <>
      <div className="glacier-map-canvas" ref={host} />
      <div className="glacier-map-status" role="status">
        {mapError ? (
          <>
            地图加载失败{" "}
            <Button
              size="small"
              onClick={() => setMapRevision((value) => value + 1)}
            >
              重试
            </Button>
          </>
        ) : !map ? (
          "正在加载地图"
        ) : !region ? (
          "选择地图标记或右侧分区查看轮廓"
        ) : !bbox ? (
          "放大地图查看冰川轮廓"
        ) : error ? (
          <>
            {error}{" "}
            <Button
              size="small"
              onClick={() => setRevision((value) => value + 1)}
            >
              重试
            </Button>
          </>
        ) : !result ? (
          "正在读取视窗内的冰川轮廓"
        ) : result.limited ? (
          `已展示 ${result.outlines.features.length} 条 · 放大查看其余轮廓`
        ) : result.outlines.features.length ? (
          `视窗内 ${result.outlines.features.length} 条 · 点击轮廓查看详情`
        ) : (
          "当前视窗无匹配轮廓"
        )}
      </div>
    </>
  );
}
