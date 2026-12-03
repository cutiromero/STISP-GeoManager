import { describe, expect, it, vi } from "vitest";
import { drawGrid } from "./canvasGrid";
import { defaultCompositionLayout } from "./layout";

const frame = { x: 60, y: 50, width: 900, height: 700 };

function drawingContext() {
  const calls = {
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    rect: vi.fn(),
    clip: vi.fn(),
    measureText: vi.fn(() => ({ width: 42 })),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fillText: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
  };
  return { calls, context: calls as unknown as CanvasRenderingContext2D };
}

describe("thematic map grid", () => {
  it("places degree and minute labels outside the four map borders", () => {
    const { calls, context } = drawingContext();
    const bounds: [number, number, number, number] = [
      95.72, 35.81, 96.26, 36.36,
    ];
    drawGrid(
      context,
      frame,
      bounds,
      {
        ...defaultCompositionLayout("", bounds).grid,
        enabled: true,
        presentation: "ticks",
        interval: 1 / 30,
      },
      5,
    );

    const labels = calls.fillText.mock.calls as unknown as [
      string,
      number,
      number,
    ][];
    expect(
      labels.some(([label, , y]) => label.includes("′") && y < frame.y),
    ).toBe(true);
    expect(labels.some(([, , y]) => y > frame.y + frame.height)).toBe(true);
    expect(calls.rotate).toHaveBeenCalledWith(Math.PI / 2);
    expect(calls.rotate).toHaveBeenCalledWith(-Math.PI / 2);
    expect(calls.clip).not.toHaveBeenCalled();
  });

  it("limits drawing work when a small interval is reused at regional scale", () => {
    const { calls, context } = drawingContext();
    const bounds: [number, number, number, number] = [70, 20, 130, 55];
    drawGrid(
      context,
      frame,
      bounds,
      {
        ...defaultCompositionLayout("", bounds).grid,
        enabled: true,
        interval: 0.0001,
      },
      5,
    );

    expect(calls.clip).toHaveBeenCalledOnce();
    expect(calls.stroke.mock.calls.length).toBeGreaterThan(0);
    expect(calls.stroke.mock.calls.length).toBeLessThan(100);
  });
});
