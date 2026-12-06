import { takenOf } from "./format";
import type { VaultItem } from "./types";

export interface Moment {
  id: string;
  title: string;
  subtitle: string;
  items: VaultItem[];
  cover: VaultItem;
  start: number;
  end: number;
}

export interface DayMemory {
  year: number;
  yearsAgo: number;
  items: VaultItem[];
  cover: VaultItem;
}

const isMedia = (it: VaultItem) => !it.isDir && (it.kind === "image" || it.kind === "video");

function fmtDay(ms: number, withYear: boolean) {
  return new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });
}

/** Photos taken on this day of the year in earlier years. */
export function onThisDay(items: VaultItem[], day: Date = new Date()): DayMemory[] {
  const m = day.getMonth();
  const d = day.getDate();
  const y = day.getFullYear();
  const byYear = new Map<number, VaultItem[]>();
  for (const it of items) {
    if (!isMedia(it)) continue;
    const t = new Date(takenOf(it));
    if (t.getMonth() === m && t.getDate() === d && t.getFullYear() < y) {
      const list = byYear.get(t.getFullYear()) ?? [];
      list.push(it);
      byYear.set(t.getFullYear(), list);
    }
  }
  return Array.from(byYear.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([year, list]) => {
      const sorted = [...list].sort((a, b) => takenOf(a) - takenOf(b));
      return { year, yearsAgo: y - year, items: sorted, cover: sorted.find((i) => i.kind === "image") ?? sorted[0] };
    });
}

/** Group photos/videos into moments: runs of media with no gap longer than 10 hours (min 6 items). */
export function buildMoments(items: VaultItem[]): Moment[] {
  const media = items.filter(isMedia).sort((a, b) => takenOf(a) - takenOf(b));
  const clusters: VaultItem[][] = [];
  let cur: VaultItem[] = [];
  let last = 0;
  for (const it of media) {
    const t = takenOf(it);
    if (cur.length && t - last > 10 * 3_600_000) {
      clusters.push(cur);
      cur = [];
    }
    cur.push(it);
    last = t;
  }
  if (cur.length) clusters.push(cur);

  const nowY = new Date().getFullYear();
  return clusters
    .filter((c) => c.length >= 6)
    .map((c) => {
      const start = takenOf(c[0]);
      const end = takenOf(c[c.length - 1]);
      const sameDay = new Date(start).toDateString() === new Date(end).toDateString();
      const year = new Date(start).getFullYear();
      const title = sameDay
        ? fmtDay(start, year !== nowY)
        : `${fmtDay(start, false)} – ${fmtDay(end, year !== nowY || new Date(end).getFullYear() !== year)}`;
      const photos = c.filter((i) => i.kind === "image").length;
      const videos = c.length - photos;
      const subtitle = `${photos ? `${photos} photo${photos > 1 ? "s" : ""}` : ""}${photos && videos ? " · " : ""}${videos ? `${videos} video${videos > 1 ? "s" : ""}` : ""}`;
      const imgs = c.filter((i) => i.kind === "image");
      const cover = imgs.length ? imgs[Math.floor(imgs.length / 2)] : c[0];
      return { id: `${start}-${c.length}`, title, subtitle, items: c, cover, start, end };
    })
    .sort((a, b) => b.start - a.start)
    .slice(0, 80);
}
