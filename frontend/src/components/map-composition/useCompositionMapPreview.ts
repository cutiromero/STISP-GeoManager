import type { Map as MapboxMap } from "mapbox-gl";
import { useEffect, useRef, useState } from "react";
import type { MapCompositionLayout } from "../../map-composition/layout";
import {
  renderCompositionMapFrame,
  type CompositionMapFrame,
} from "../../map-composition/render";

export const previewDpi = 96;

interface PreviewOptions {
  map: MapboxMap | null;
  frame: CompositionMapFrame | undefined;
  basemapId: MapCompositionLayout["basemapId"];
  accessToken?: string;
  active: boolean;
  revision: object;
}

interface Preview {
  map: MapboxMap;
  revision: object;
  accessToken: string | undefined;
  key: string;
  image?: ImageBitmap;
  error?: string;
}

export function useCompositionMapPreview({
  map,
  frame,
  basemapId,
  accessToken,
  active,
  revision,
}: PreviewOptions) {
  const [result, setResult] = useState<Preview>();
  const [retryCount, setRetryCount] = useState(0);
  const cache = useRef(new Map<string, ImageBitmap>());
  const key = frame?.key;

  useEffect(() => {
    const images = cache.current;
    setResult(undefined);
    return () => {
      for (const image of images.values()) image.close();
      images.clear();
    };
  }, [map, revision, accessToken]);

  useEffect(() => {
    if (!active || !frame || !map) return;
    const images = cache.current;
    const cached = images.get(frame.key);
    if (cached) {
      images.delete(frame.key);
      images.set(frame.key, cached);
      setResult({ map, revision, accessToken, key: frame.key, image: cached });
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void renderCompositionMapFrame(
        map,
        frame,
        basemapId,
        accessToken,
        controller.signal,
      )
        .then(createImageBitmap)
        .then((image) => {
          if (controller.signal.aborted) {
            image.close();
            return;
          }
          if (images.size >= 4) {
            const oldest = images.keys().next().value!;
            images.get(oldest)?.close();
            images.delete(oldest);
          }
          images.set(frame.key, image);
          setResult({ map, revision, accessToken, key: frame.key, image });
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setResult((previous) => ({
            map,
            revision,
            accessToken,
            key: frame.key,
            image:
              previous?.map === map && previous.revision === revision
                ? previous.image
                : undefined,
            error:
              error instanceof Error && error.message
                ? error.message
                : "地图预览失败",
          }));
        });
    }, 160);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [active, key, map, revision, basemapId, accessToken, retryCount]);

  const current =
    result?.map === map &&
    result.revision === revision &&
    result.accessToken === accessToken
      ? result
      : undefined;
  return {
    image: current?.image,
    error: current?.key === key ? current?.error : undefined,
    pending: Boolean(frame && current?.key !== key),
    retry: () => {
      setResult((previous) =>
        previous?.image
          ? { ...previous, key: "", error: undefined }
          : undefined,
      );
      setRetryCount((count) => count + 1);
    },
  };
}
