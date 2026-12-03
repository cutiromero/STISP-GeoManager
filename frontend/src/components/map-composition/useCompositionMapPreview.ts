import type { Map as MapboxMap, StyleSpecification } from "mapbox-gl";
import { useEffect, useRef, useState } from "react";
import type { MapCompositionLayout } from "../../map-composition/layout";
import {
  createCompositionMapPreview,
  type CompositionMapFrame,
  type CompositionPreviewImage,
} from "../../map-composition/render";

export const previewDpi = 96;
const settleDelayMs = 80;
const showProgressAfterMs = 250;
const cacheSize = 3;
type Renderer = ReturnType<typeof createCompositionMapPreview>;

interface PreviewOptions {
  map: MapboxMap | null;
  frame: CompositionMapFrame | undefined;
  basemapId: MapCompositionLayout["basemapId"];
  accessToken?: string;
  active: boolean;
  revision: object;
  styleTransform?: (style: StyleSpecification) => StyleSpecification;
  sourcePrepared?: boolean;
}

interface Preview {
  renderer: Renderer;
  key: string;
  image?: CompositionPreviewImage;
  pending?: boolean;
  error?: string;
}

export function useCompositionMapPreview({
  map,
  frame,
  basemapId,
  accessToken,
  active,
  revision,
  styleTransform,
  sourcePrepared,
}: PreviewOptions) {
  const [result, setResult] = useState<Preview>();
  const [retryCount, setRetryCount] = useState(0);
  const renderer = useRef<Renderer>(undefined);
  const images = useRef(new Map<string, CompositionPreviewImage>());
  const incremental = useRef<CompositionPreviewImage>(undefined);
  const hasFrame = frame !== undefined;
  const key = frame?.key;

  useEffect(() => {
    if (!active || !hasFrame || !map) return;
    const engine = createCompositionMapPreview(map, {
      basemapId,
      accessToken,
      styleTransform,
      sourcePrepared,
    });
    const cache = images.current;
    renderer.current = engine;
    return () => {
      renderer.current = undefined;
      engine.dispose();
      for (const image of cache.values()) image.bitmap.close();
      cache.clear();
      incremental.current?.bitmap.close();
      incremental.current = undefined;
    };
  }, [
    active,
    hasFrame,
    map,
    revision,
    basemapId,
    accessToken,
    styleTransform,
    sourcePrepared,
    retryCount,
  ]);

  useEffect(() => {
    const engine = renderer.current;
    if (!frame || !engine) return;
    const cache = images.current;
    const clearProgress = () => {
      const previous = incremental.current;
      incremental.current = undefined;
      if (previous) requestAnimationFrame(() => previous.bitmap.close());
    };
    const cached = cache.get(frame.key);
    if (cached) {
      cache.delete(frame.key);
      cache.set(frame.key, cached);
      clearProgress();
      setResult({ renderer: engine, key: frame.key, image: cached });
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    const timer = window.setTimeout(async () => {
      const started = performance.now();
      try {
        const complete = await engine.render(frame, signal, (image) => {
          // Keep the previous view aligned with the new camera while fast
          // frames load. For longer refreshes, progressively show loaded tiles.
          if (
            signal.aborted ||
            (cache.size && performance.now() - started < showProgressAfterMs)
          ) {
            image.bitmap.close();
            return;
          }
          clearProgress();
          incremental.current = image;
          setResult({ renderer: engine, key: frame.key, image, pending: true });
        });
        if (signal.aborted) {
          complete.bitmap.close();
          return;
        }
        clearProgress();
        if (cache.size >= cacheSize) {
          const oldest = cache.keys().next().value!;
          const outgoing = cache.get(oldest);
          if (outgoing) requestAnimationFrame(() => outgoing.bitmap.close());
          cache.delete(oldest);
        }
        cache.set(frame.key, complete);
        setResult({ renderer: engine, key: frame.key, image: complete });
      } catch (error) {
        if (signal.aborted) return;
        setResult((previous) => ({
          renderer: engine,
          key: frame.key,
          image: previous?.renderer === engine ? previous.image : undefined,
          error:
            error instanceof Error && error.message
              ? error.message
              : "地图预览失败",
        }));
      }
    }, settleDelayMs);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    active,
    key,
    map,
    revision,
    basemapId,
    accessToken,
    styleTransform,
    sourcePrepared,
    retryCount,
  ]);

  const current =
    active && result?.renderer === renderer.current ? result : undefined;
  return {
    image: current?.image,
    error: current?.key === key ? current?.error : undefined,
    pending: Boolean(
      active && frame && (current?.key !== key || current?.pending),
    ),
    retry: () => {
      setResult(undefined);
      setRetryCount((count) => count + 1);
    },
  };
}
