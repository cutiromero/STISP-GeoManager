import { render, screen } from "@testing-library/react";
import mapboxStyles from "mapbox-gl/dist/mapbox-gl.css?inline";
import { expect, it } from "vitest";
import inventoryStyles from "./glacier-inventory.css?inline";

it("编目地图在正式构建的样式加载顺序下撑满面板", () => {
  render(
    <>
      <style>{inventoryStyles}</style>
      <style>{mapboxStyles}</style>
      <section
        aria-label="冰川编目地图"
        className="glacier-inventory-map"
        style={{ width: 600, height: 400 }}
      >
        <div
          className="glacier-map-canvas mapboxgl-map"
          data-testid="map-host"
        />
      </section>
    </>,
  );

  const panel = screen.getByRole("region", { name: "冰川编目地图" });
  const host = screen.getByTestId("map-host");
  expect(getComputedStyle(host).position).toBe("absolute");
  expect(host.clientWidth).toBe(panel.clientWidth);
  expect(host.clientHeight).toBe(panel.clientHeight);
});
