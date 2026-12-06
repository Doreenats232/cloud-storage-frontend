import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { VaultClient } from "../lib/api";
import { dateGroupLabel, takenOf } from "../lib/format";
import type { VaultItem } from "../lib/types";
import { MediaThumb } from "./MediaThumb";

interface PhotoGridProps {
  items: VaultItem[];
  client: VaultClient;
  selected: Set<string>;
  onOpen: (index: number) => void;
  onToggle: (id: string) => void;
  favs: Set<string>;
  onFav: (id: string) => void;
}

const GAP = 6;
const HEADER_H = 40;
const OVERSCAN = 700; // px above/below the screen that stay mounted

type Row =
  | { type: "header"; label: string; count: number; y: number; h: number }
  | { type: "tiles"; entries: { item: VaultItem; index: number }[]; y: number; h: number };

function scrollParent(el: HTMLElement | null): HTMLElement | Window {
  let p = el?.parentElement ?? null;
  while (p) {
    const o = getComputedStyle(p).overflowY;
    if (o === "auto" || o === "scroll") return p;
    p = p.parentElement;
  }
  return window;
}

/** Date-grouped photo grid that only keeps the rows near the screen in the page (smooth with thousands of photos). */
function PhotoGridBase({ items, client, selected, onOpen, onToggle, favs, onFav }: PhotoGridProps) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [win, setWin] = useState({ top: 0, height: 800 });

  const groups = useMemo(() => {
    const out: { label: string; entries: { item: VaultItem; index: number }[] }[] = [];
    const byLabel = new Map<string, (typeof out)[number]>();
    items.forEach((item, index) => {
      const label = dateGroupLabel(takenOf(item));
      let g = byLabel.get(label);
      if (!g) {
        g = { label, entries: [] };
        byLabel.set(label, g);
        out.push(g);
      }
      g.entries.push({ item, index });
    });
    return out;
  }, [items]);

  const cols = Math.max(2, Math.floor((width + GAP) / ((width < 640 ? 112 : 132) + GAP)));
  const tile = width > 0 ? (width - GAP * (cols - 1)) / cols : 0;

  const { rows, total } = useMemo(() => {
    const rows: Row[] = [];
    let y = 0;
    for (const g of groups) {
      rows.push({ type: "header", label: g.label, count: g.entries.length, y, h: HEADER_H });
      y += HEADER_H;
      for (let i = 0; i < g.entries.length; i += cols) {
        const h = tile + GAP;
        rows.push({ type: "tiles", entries: g.entries.slice(i, i + cols), y, h });
        y += h;
      }
      y += 8;
    }
    return { rows, total: y };
  }, [groups, cols, tile]);

  const measure = useCallback(() => {
    const el = box.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const sp = scrollParent(el);
    const rect = el.getBoundingClientRect();
    if (sp instanceof Window) setWin({ top: Math.max(0, -rect.top), height: window.innerHeight });
    else {
      const pr = sp.getBoundingClientRect();
      setWin({ top: Math.max(0, pr.top - rect.top), height: sp.clientHeight });
    }
  }, []);

  useLayoutEffect(() => {
    measure();
  }, [measure]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const sp = scrollParent(el);
    let raf = 0;
    const tick = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    sp.addEventListener("scroll", tick, { passive: true });
    window.addEventListener("resize", tick);
    const ro = new ResizeObserver(tick);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      sp.removeEventListener("scroll", tick);
      window.removeEventListener("resize", tick);
      ro.disconnect();
    };
  }, [measure]);

  const selectActive = selected.size > 0;
  const from = win.top - OVERSCAN;
  const to = win.top + win.height + OVERSCAN;
  const visible = rows.filter((r) => r.y + r.h >= from && r.y <= to);

  return (
    <div ref={box} className="relative w-full" style={{ height: total, marginBottom: 112 }}>
      {width > 0 &&
        visible.map((r) =>
          r.type === "header" ? (
            <h3 key={`h-${r.y}`} className="absolute inset-x-0 flex items-end gap-2 pb-2 text-sm font-semibold text-white" style={{ top: r.y, height: r.h }}>
              {r.label}
              <span className="text-xs font-normal text-zinc-500">{r.count}</span>
            </h3>
          ) : (
            <div key={`r-${r.y}`} className="absolute inset-x-0 grid" style={{ top: r.y, gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: GAP }}>
              {r.entries.map(({ item, index }) => (
                <MediaThumb
                  key={item.id}
                  item={item}
                  index={index}
                  client={client}
                  selected={selected.has(item.id)}
                  selectActive={selectActive}
                  fav={favs.has(item.id)}
                  onFav={onFav}
                  onOpen={onOpen}
                  onToggle={onToggle}
                />
              ))}
            </div>
          )
        )}
    </div>
  );
}

export const PhotoGrid = memo(PhotoGridBase);
