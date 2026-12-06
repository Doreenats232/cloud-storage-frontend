import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import type { VaultClient } from "../lib/api";
import type { VaultItem } from "../lib/types";
import { cn } from "../utils/cn";
import { btn, Modal } from "./ui";

type Layout = "grid" | "hero" | "strip";
const BGS = [
  { id: "#0b0b14", label: "Dark" },
  { id: "#f4f4f8", label: "Light" },
  { id: "#4c1d95", label: "Violet" },
];
const SIZE = 1600;
const GAP = 16;

function cells(layout: Layout, n: number): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  if (layout === "grid") {
    const cols = Math.ceil(Math.sqrt(n));
    const rows = Math.ceil(n / cols);
    const w = (SIZE - GAP * (cols + 1)) / cols;
    const h = (SIZE - GAP * (rows + 1)) / rows;
    for (let i = 0; i < n; i++) out.push([GAP + (i % cols) * (w + GAP), GAP + Math.floor(i / cols) * (h + GAP), w, h]);
  } else if (layout === "hero") {
    const half = (SIZE - GAP * 3) / 2;
    out.push([GAP, GAP, half, SIZE - GAP * 2]);
    const rest = n - 1;
    const cols = rest > 4 ? 2 : 1;
    const rows = Math.ceil(rest / cols);
    const w = (half - GAP * (cols - 1)) / cols;
    const h = (SIZE - GAP * (rows + 1)) / rows;
    for (let i = 0; i < rest; i++) out.push([GAP * 2 + half + (i % cols) * (w + GAP), GAP + Math.floor(i / cols) * (h + GAP), w, h]);
  } else {
    const rows = n > 4 ? 2 : 1;
    const perRow = Math.ceil(n / rows);
    const h = (SIZE - GAP * (rows + 1)) / rows;
    for (let r = 0; r < rows; r++) {
      const inRow = Math.min(perRow, n - r * perRow);
      const w = (SIZE - GAP * (inRow + 1)) / inRow;
      for (let c = 0; c < inRow; c++) out.push([GAP + c * (w + GAP), GAP + r * (h + GAP), w, h]);
    }
  }
  return out;
}

export function CollageModal({
  items,
  client,
  onClose,
  onSave,
}: {
  items: VaultItem[];
  client: VaultClient;
  onClose: () => void;
  onSave: (file: File) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [bitmaps, setBitmaps] = useState<ImageBitmap[]>([]);
  const [layout, setLayout] = useState<Layout>("grid");
  const [bg, setBg] = useState(BGS[0].id);
  const [error, setError] = useState<string | null>(null);

  // load photos one at a time, shrunk while decoding, so a phone never runs out of memory
  useEffect(() => {
    let dead = false;
    void (async () => {
      const out: ImageBitmap[] = [];
      try {
        for (const it of items) {
          const res = await fetch(client.streamUrl(it.id, it.path));
          if (!res.ok) throw new Error(`Couldn't load ${it.name}`);
          const blob = await res.blob();
          out.push(await createImageBitmap(blob, { resizeWidth: 900, resizeQuality: "medium" }));
          if (dead) return;
          setBitmaps([...out]);
        }
      } catch (e) {
        if (!dead) setError(e instanceof Error ? e.message : "Couldn't load the photos");
      }
    })();
    return () => {
      dead = true;
    };
  }, [items, client]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || bitmaps.length === 0) return;
    c.width = SIZE;
    c.height = SIZE;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, SIZE, SIZE);
    const rects = cells(layout, bitmaps.length);
    bitmaps.forEach((b, i) => {
      const [x, y, w, h] = rects[i];
      const scale = Math.max(w / b.width, h / b.height);
      const sw = w / scale;
      const sh = h / scale;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 20);
      ctx.clip();
      ctx.drawImage(b, (b.width - sw) / 2, (b.height - sh) / 2, sw, sh, x, y, w, h);
      ctx.restore();
    });
  }, [bitmaps, layout, bg]);

  const save = () => {
    canvas.current?.toBlob(
      (blob) => {
        if (!blob) return;
        onSave(new File([blob], `collage-${Date.now()}.jpg`, { type: "image/jpeg" }));
        onClose();
      },
      "image/jpeg",
      0.9
    );
  };

  const loading = bitmaps.length < items.length && !error;
  return (
    <Modal title="Collage" subtitle={`${items.length} photos`} onClose={onClose} narrow zIndex="z-[80]">
      <div className="mb-3 flex flex-wrap gap-2">
        {(["grid", "hero", "strip"] as Layout[]).map((l) => (
          <button key={l} onClick={() => setLayout(l)} className={cn("rounded-full px-3 py-1.5 text-xs font-medium capitalize ring-1", layout === l ? "bg-violet-500/20 text-violet-100 ring-violet-400/50" : "text-zinc-400 ring-white/10")}>
            {l}
          </button>
        ))}
        <span className="mx-1 w-px bg-white/10" />
        {BGS.map((b) => (
          <button key={b.id} onClick={() => setBg(b.id)} className={cn("rounded-full px-3 py-1.5 text-xs font-medium ring-1", bg === b.id ? "bg-violet-500/20 text-violet-100 ring-violet-400/50" : "text-zinc-400 ring-white/10")}>
            {b.label}
          </button>
        ))}
      </div>
      <div className="relative overflow-hidden rounded-xl ring-1 ring-white/10">
        <canvas ref={canvas} className="block aspect-square w-full" />
        {loading && (
          <div className="absolute inset-0 grid place-items-center bg-black/40">
            <Loader2 className="h-6 w-6 animate-spin text-violet-300" />
          </div>
        )}
      </div>
      {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
      <button onClick={save} disabled={loading || !!error || bitmaps.length === 0} className={cn(btn.primary, "mt-4 w-full")}>
        Save to my vault
      </button>
    </Modal>
  );
}
