import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { expect, it } from "vitest";
import {
  defaultCompositionLayout,
  panMapBounds,
} from "../../map-composition/layout";
import {
  getCompositionMapFrames,
  drawCompositionPreview,
} from "../../map-composition/render";
import {
  previewDpi,
  useCompositionMapPreview,
} from "./useCompositionMapPreview";

it("reprojects known map features immediately while real Mapbox paints the new camera", async () => {
  const baseApiUrl = mapboxgl.baseApiUrl;
  mapboxgl.baseApiUrl = "http://localhost";
  const sourceBox = document.createElement("div");
  document.body.appendChild(sourceBox);
  sourceBox.style.width = "64px";
  sourceBox.style.height = "64px";
  const markerColor = "#c5276e";
  const source = new mapboxgl.Map({
    container: sourceBox,
    interactive: false,
    projection: "mercator",
    style: {
      version: 8,
      sources: {
        marker: {
          type: "geojson",
          data: {
            type: "Feature",
            properties: {},
            geometry: { type: "Point", coordinates: [85, 40] },
          },
        },
      },
      layers: [
        {
          id: "marker",
          type: "circle",
          source: "marker",
          paint: { "circle-color": markerColor, "circle-radius": 20 },
        },
      ],
    },
    center: [85, 40],
    zoom: 2,
    testMode: true,
  });
  const sourceReady = new Promise<void>((resolve) => {
    source.once("style.load", resolve);
  });
  function Preview() {
    const [layout, setLayout] = useState(() => {
      const initial = defaultCompositionLayout("制图相机", [80, 35, 90, 45]);
      return { ...initial, overview: { ...initial.overview, enabled: false } };
    });
    const canvas = useRef<HTMLCanvasElement>(null);
    const revision = useMemo(() => ({}), []);
    const frame = getCompositionMapFrames(layout, previewDpi).mapFrame;
    const result = useCompositionMapPreview({
      map: source,
      frame,
      revision,
      basemapId: undefined,
      active: true,
      styleTransform: withoutNetwork,
      sourcePrepared: true,
    });
    useLayoutEffect(() => {
      if (!canvas.current) return;
      drawCompositionPreview(
        canvas.current,
        layout,
        [],
        { mapFrame: result.image },
        previewDpi,
      );
    }, [layout, result.image]);
    return (
      <>
        <button
          type="button"
          onClick={() =>
            setLayout((previous) => ({
              ...previous,
              mapFrame: {
                ...previous.mapFrame,
                bounds: panMapBounds(previous.mapFrame.bounds, 0.2, 0),
              },
            }))
          }
        >
          地图范围向右平移
        </button>
        <canvas ref={canvas} role="img" aria-label="专题图" />
        {result.error && <output>{result.error}</output>}
        {result.pending && <output>加载中</output>}
      </>
    );
  }
  await sourceReady;
  const existing = document.querySelectorAll(".mapboxgl-canvas").length;
  const ui = render(<Preview />);
  try {
    const canvas = screen.getByRole("img", {
      name: "专题图",
    }) as HTMLCanvasElement;
    const context = canvas.getContext("2d")!;
    function markerX() {
      const pixels = context.getImageData(
        0,
        0,
        canvas.width,
        canvas.height,
      ).data;
      for (let index = 0; index < pixels.length; index += 4) {
        if (
          pixels[index] === 197 &&
          pixels[index + 1] === 39 &&
          pixels[index + 2] === 110
        )
          return (index / 4) % canvas.width;
      }
      return undefined;
    }
    await waitFor(() => expect(markerX()).toBeDefined(), { timeout: 5000 });
    await waitFor(() => expect(screen.queryByText("加载中")).toBeNull(), {
      timeout: 5000,
    });
    const prior = markerX()!;
    const renderer = [...document.querySelectorAll(".mapboxgl-canvas")].at(-1);
    expect(document.querySelectorAll(".mapboxgl-canvas")).toHaveLength(
      existing + 1,
    );
    fireEvent.click(screen.getByRole("button", { name: "地图范围向右平移" }));
    expect(markerX()).toBeLessThan(prior);
    expect(screen.getByText("加载中")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("加载中")).toBeNull(), {
      timeout: 5000,
    });
    expect(markerX()).toBeLessThan(prior);
    expect(document.querySelectorAll(".mapboxgl-canvas")).toHaveLength(
      existing + 1,
    );
    expect([...document.querySelectorAll(".mapboxgl-canvas")].at(-1)).toBe(
      renderer,
    );
    ui.unmount();
    expect(document.querySelectorAll(".mapboxgl-canvas")).toHaveLength(
      existing,
    );
  } finally {
    ui.unmount();
    source.remove();
    sourceBox.remove();
    mapboxgl.baseApiUrl = baseApiUrl;
  }
});

function withoutNetwork(
  style: mapboxgl.StyleSpecification,
): mapboxgl.StyleSpecification {
  return {
    ...style,
    sources: { marker: style.sources.marker! },
    layers: style.layers.filter((layer) => layer.id === "marker"),
  };
}
