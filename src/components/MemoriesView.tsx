import { useMemo } from "react";
import { Film, Play, Sparkles } from "lucide-react";
import type { VaultClient } from "../lib/api";
import { buildMoments, onThisDay } from "../lib/memories";
import type { VaultItem } from "../lib/types";
import { useThumb } from "../hooks/useThumb";
import { EmptyState } from "./States";

function Cover({ item, client }: { item: VaultItem; client: VaultClient }) {
  const { src } = useThumb(item, client);
  return src ? (
    <img src={src} alt="" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
  ) : (
    <div className="skeleton absolute inset-0 grid place-items-center">{item.kind === "video" && <Film className="h-6 w-6 text-zinc-500" />}</div>
  );
}

interface Props {
  items: VaultItem[];
  client: VaultClient;
  onPlay: (title: string, items: VaultItem[]) => void;
}

/** "On this day" cards and auto-made moments (photos taken close together). */
export function MemoriesView({ items, client, onPlay }: Props) {
  const today = useMemo(() => onThisDay(items), [items]);
  const moments = useMemo(() => buildMoments(items), [items]);

  if (today.length === 0 && moments.length === 0) {
    return <EmptyState icon={Sparkles} title="No memories yet" body="Moments appear when you have 6 or more photos or videos taken close together." />;
  }

  return (
    <div className="space-y-8 pb-28 md:pb-10">
      {today.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <Sparkles className="h-4 w-4 text-amber-300" /> On this day
          </h2>
          <div className="scroll-thin -mx-3 flex gap-3 overflow-x-auto px-3 pb-1">
            {today.map((m) => (
              <button
                key={m.year}
                onClick={() => onPlay(`${m.yearsAgo} year${m.yearsAgo > 1 ? "s" : ""} ago`, m.items)}
                className="relative aspect-[4/5] w-44 shrink-0 overflow-hidden rounded-2xl bg-white/[0.04] text-left ring-1 ring-white/10 md:w-52"
              >
                <Cover item={m.cover} client={client} />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 pt-10">
                  <span className="block text-sm font-semibold text-white">
                    {m.yearsAgo} year{m.yearsAgo > 1 ? "s" : ""} ago
                  </span>
                  <span className="block text-xs text-zinc-300">
                    {m.year} · {m.items.length} item{m.items.length > 1 ? "s" : ""}
                  </span>
                </span>
                <span className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-black/50">
                  <Play className="h-4 w-4 fill-white text-white" />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {moments.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold text-white">Moments</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {moments.map((m) => (
              <button
                key={m.id}
                onClick={() => onPlay(m.title, m.items)}
                className="relative aspect-square overflow-hidden rounded-2xl bg-white/[0.04] text-left ring-1 ring-white/10"
              >
                <Cover item={m.cover} client={client} />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 pt-10">
                  <span className="block truncate text-sm font-semibold text-white">{m.title}</span>
                  <span className="block truncate text-xs text-zinc-300">{m.subtitle}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
