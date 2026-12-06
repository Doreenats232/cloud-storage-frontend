import { useMemo, useState } from "react";
import { Check, Trash2 } from "lucide-react";
import { formatSize } from "../lib/format";
import { readActivity, relativeTime } from "../lib/activityLog";
import type { Kind, VaultItem } from "../lib/types";
import { cn } from "../utils/cn";
import { btn } from "./ui";

const KIND_LABEL: Record<string, string> = { image: "Photos", video: "Videos", audio: "Audio", app: "Apps", doc: "Documents", archive: "Archives", other: "Other" };
const KIND_BAR: Record<string, string> = {
  image: "bg-violet-500",
  video: "bg-pink-500",
  audio: "bg-emerald-500",
  app: "bg-sky-500",
  doc: "bg-amber-500",
  archive: "bg-orange-500",
  other: "bg-zinc-500",
};

/** "photo (1).jpg", "photo-copy.jpg" and "photo.jpg" count as the same name. */
function normName(n: string): string {
  return n
    .toLowerCase()
    .replace(/\s*\(\d+\)(?=\.[^.]+$|$)/, "")
    .replace(/[-_ ]copy(?=\.[^.]+$|$)/, "");
}

function dt(ms: number): string {
  return new Date(ms).toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function useReportData(items: VaultItem[]) {
  return useMemo(() => {
    const files = items.filter((it) => !it.isDir);
    const bytes = files.reduce((a, f) => a + f.size, 0);
    const byKind = new Map<string, { bytes: number; count: number }>();
    for (const f of files) {
      const k: Kind | string = f.kind === "folder" ? "other" : f.kind;
      const cur = byKind.get(k) ?? { bytes: 0, count: 0 };
      cur.bytes += f.size;
      cur.count += 1;
      byKind.set(k, cur);
    }
    const kinds = Array.from(byKind.entries()).sort((a, b) => b[1].bytes - a[1].bytes);
    const largest = [...files].sort((a, b) => b.size - a.size).slice(0, 10);

    const groups = new Map<string, VaultItem[]>();
    for (const f of files) {
      if (f.size < 1024) continue;
      const key = `${f.size}|${normName(f.name)}`;
      const g = groups.get(key);
      if (g) g.push(f);
      else groups.set(key, [f]);
    }
    const dupes = Array.from(groups.entries())
      .filter(([, g]) => g.length > 1)
      .map(([key, g]) => ({ key, name: g[0].name, size: g[0].size, items: g, wasted: g[0].size * (g.length - 1) }))
      .sort((a, b) => b.wasted - a.wasted);
    return { fileCount: files.length, bytes, kinds, largest, dupes, reclaimable: dupes.reduce((a, d) => a + d.wasted, 0) };
  }, [items]);
}

export function ReportContent({
  items,
  onDelete,
  notify,
}: {
  items: VaultItem[];
  onDelete: (items: VaultItem[]) => void;
  notify: (m: string, tone?: "ok" | "err") => void;
}) {
  const [tab, setTab] = useState<"storage" | "duplicates" | "activity">("storage");
  const data = useReportData(items);
  const activity = useMemo(() => readActivity(), []);

  return (
    <div>
      <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl bg-black/30 p-1 text-xs font-medium">
        {(["storage", "duplicates", "activity"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn("rounded-lg py-2 capitalize transition", tab === t ? "bg-white/10 text-white" : "text-zinc-500 hover:text-zinc-300")}>
            {t}
            {t === "duplicates" && data.dupes.length > 0 && <span className="ml-1.5 text-amber-300">{data.dupes.length}</span>}
          </button>
        ))}
      </div>

      {tab === "storage" && (
        <div className="space-y-6">
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/5">
            {data.kinds.map(([k, v]) => (
              <span key={k} className={KIND_BAR[k] ?? "bg-zinc-500"} style={{ width: `${data.bytes ? (v.bytes / data.bytes) * 100 : 0}%` }} title={KIND_LABEL[k] ?? k} />
            ))}
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {data.kinds.map(([k, v]) => (
              <li key={k} className="flex items-center gap-3 rounded-xl bg-white/[0.03] px-3 py-2.5 ring-1 ring-white/5">
                <span className={cn("h-2.5 w-2.5 rounded-full", KIND_BAR[k] ?? "bg-zinc-500")} />
                <span className="flex-1 text-sm text-zinc-200">{KIND_LABEL[k] ?? k}</span>
                <span className="text-xs tabular-nums text-zinc-500">{v.count}</span>
                <span className="w-20 text-right text-sm tabular-nums text-zinc-300">{formatSize(v.bytes)}</span>
              </li>
            ))}
          </ul>
          {data.largest.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">Largest files</p>
              <ul className="divide-y divide-white/5 rounded-xl bg-white/[0.02] ring-1 ring-white/5">
                {data.largest.map((it) => (
                  <li key={it.id} className="flex items-center gap-3 px-3 py-2">
                    <span className="min-w-0 flex-1 truncate text-sm text-zinc-200">{it.name}</span>
                    <span className="text-xs tabular-nums text-zinc-400">{formatSize(it.size)}</span>
                    <button onClick={() => onDelete([it])} className={cn(btn.icon, "h-8 w-8 hover:text-rose-300")} aria-label="Delete">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {tab === "duplicates" && (
        <div className="space-y-4">
          {data.dupes.length === 0 && <p className="py-8 text-center text-sm text-zinc-500">No duplicates found. Nice and tidy.</p>}
          {data.dupes.length > 0 && (
            <p className="text-sm text-zinc-400">
              About <span className="font-semibold text-amber-300">{formatSize(data.reclaimable)}</span> can be freed by removing extra copies (same name and size). The newest copy of each is kept.
            </p>
          )}
          {data.dupes.slice(0, 40).map((g) => {
            const [keep, ...extra] = [...g.items].sort((a, b) => b.mtime - a.mtime);
            return (
              <div key={g.key} className="rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/5">
                <div className="mb-2 flex flex-wrap items-center gap-3">
                  <p className="min-w-0 flex-1 truncate text-sm font-medium text-white">{g.name}</p>
                  <span className="text-xs text-zinc-500">
                    {g.items.length} copies · {formatSize(g.size)}
                  </span>
                  <button
                    onClick={() => (extra.length ? onDelete(extra) : notify("Nothing to remove", "err"))}
                    className={cn(btn.soft, "py-1.5 text-xs")}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove {extra.length} extra
                  </button>
                </div>
                <ul className="space-y-1 text-xs text-zinc-500">
                  <li className="truncate text-zinc-300">
                    Keep · {dt(keep.mtime)} · {keep.path}
                  </li>
                  {extra.map((e) => (
                    <li key={e.id} className="truncate">
                      Copy · {dt(e.mtime)} · {e.path}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      {tab === "activity" && (
        <div>
          {activity.length === 0 && <p className="py-8 text-center text-sm text-zinc-500">No activity yet.</p>}
          <ul className="divide-y divide-white/5">
            {activity.map((a) => (
              <li key={a.id} className="flex items-start gap-3 py-2.5">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-white/5 text-zinc-400">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1 text-sm text-zinc-200">{a.message}</span>
                <span className="shrink-0 text-xs text-zinc-500">{relativeTime(a.at)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
