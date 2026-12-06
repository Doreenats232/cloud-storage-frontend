import { useEffect, useState } from "react";
import type { VaultClient } from "../lib/api";
import { requestSlot, requestVideoSlot, thumbCache } from "../lib/slots";
import { getThumb, putThumb } from "../lib/thumbdb";
import { videoThumb } from "../lib/videothumb";
import type { VaultItem } from "../lib/types";

const THUMB = 360;

/** Download the full image once, shrink it to a small thumbnail and cache that. */
function loadThumb(url: string, id: string, done: (src: string | null) => void): () => void {
  let cancelled = false;
  const attempt = (cors: boolean) => {
    const img = new Image();
    if (cors) img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      if (cancelled) return;
      try {
        const r = Math.min(1, THUMB / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.naturalWidth * r));
        c.height = Math.max(1, Math.round(img.naturalHeight * r));
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(
          (b) => {
            if (cancelled) return;
            if (!b) return done(url);
            const u = URL.createObjectURL(b);
            thumbCache.set(id, u);
            void putThumb(id, b);
            done(u);
          },
          "image/jpeg",
          0.72
        );
      } catch {
        done(url);
      }
    };
    img.onerror = () => {
      if (cancelled) return;
      if (cors) attempt(false);
      else done(null);
    };
    img.src = url;
    stop = () => {
      img.onload = null;
      img.onerror = null;
      img.src = "";
    };
  };
  let stop = () => undefined as void;
  attempt(true);
  return () => {
    cancelled = true;
    stop();
  };
}


/** Small preview picture for a photo or video: saved copy, TeraBox thumbnail, or a frame/shrunk original. */
export function useThumb(item: VaultItem, client: VaultClient) {
  const isVideo = item.kind === "video";
  const [src, setSrc] = useState<string | null>(() => thumbCache.get(item.id) ?? null);
  const [failed, setFailed] = useState(false);
  const [thumbBad, setThumbBad] = useState(false);

  useEffect(() => {
    if (src || failed) return;
    let dead = false;
    let stop: (() => void) | undefined;
    let release: () => void = () => undefined;
    void (async () => {
      const saved = await getThumb(item.id);
      if (dead) return;
      if (saved) {
        const u = URL.createObjectURL(saved);
        thumbCache.set(item.id, u);
        setSrc(u);
        return;
      }
      const source = item.thumb && !thumbBad ? item.thumb : null;
      const streamUrl = client.streamUrl(item.id, item.path);
      if (source) {
        release = requestSlot(() => {
          stop = loadThumb(source, item.id, (s) => {
            if (s) setSrc(s);
            else setThumbBad(true);
            release();
          });
        });
      } else if (isVideo) {
        release = requestVideoSlot(() => {
          stop = videoThumb(streamUrl, (blob) => {
            if (blob) {
              void putThumb(item.id, blob);
              const u = URL.createObjectURL(blob);
              thumbCache.set(item.id, u);
              setSrc(u);
            } else setFailed(true);
            release();
          });
        });
      } else {
        release = requestSlot(() => {
          stop = loadThumb(streamUrl, item.id, (s) => {
            if (s) setSrc(s);
            else setFailed(true);
            release();
          });
        });
      }
    })();
    return () => {
      dead = true;
      stop?.();
      release();
    };
  }, [isVideo, src, failed, thumbBad, client, item.id, item.path, item.thumb]);

  return { src, failed, thumbBad, setThumbBad, setFailed, setSrc };
}
