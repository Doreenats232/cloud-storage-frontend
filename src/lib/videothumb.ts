/** Grab one frame from a video (streamed through the vault) as a small JPEG. Returns a cancel function. */
export function videoThumb(url: string, done: (blob: Blob | null) => void): () => void {
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.crossOrigin = "anonymous";
  let finished = false;
  let cancelled = false;

  const fin = (blob: Blob | null) => {
    if (finished) return;
    finished = true;
    window.clearTimeout(timer);
    v.onloadedmetadata = v.onseeked = v.onerror = null;
    v.removeAttribute("src");
    v.load();
    if (!cancelled) done(blob);
  };
  const timer = window.setTimeout(() => fin(null), 25000);

  v.onloadedmetadata = () => {
    const t = Math.min(1, (v.duration || 2) * 0.1);
    v.currentTime = isFinite(t) && t > 0 ? t : 0.1;
  };
  v.onseeked = () => {
    try {
      const w = v.videoWidth;
      const h = v.videoHeight;
      if (!w || !h) return fin(null);
      const r = Math.min(1, 360 / Math.max(w, h));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(w * r));
      c.height = Math.max(1, Math.round(h * r));
      c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
      c.toBlob((b) => fin(b), "image/jpeg", 0.72);
    } catch {
      fin(null);
    }
  };
  v.onerror = () => fin(null);
  v.src = url;

  return () => {
    cancelled = true;
    fin(null);
  };
}
