import { useMemo } from "react";
import type { VaultClient } from "../lib/api";
import { dateGroupLabel } from "../lib/format";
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

/** Google-Photos-style grid: date sections over a tight, responsive tile grid. */
export function PhotoGrid({ items, client, selected, onOpen, onToggle, favs, onFav }: PhotoGridProps) {
  const groups = useMemo(() => {
    const out: { label: string; entries: { item: VaultItem; index: number }[] }[] = [];
    const byLabel = new Map<string, (typeof out)[number]>();
    items.forEach((item, index) => {
      const label = dateGroupLabel(item.mtime);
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

  const selectActive = selected.size > 0;

  return (
    <div className="space-y-6 pb-28 md:pb-10">
      {groups.map((g) => (
        <section key={g.label} className="photo-section">
          <h3 className="sticky top-0 z-10 -mx-1 mb-2 flex items-baseline gap-2 bg-ink-950/90 px-1 py-2 text-sm font-semibold text-white">
            {g.label}
            <span className="text-xs font-normal text-zinc-500">{g.entries.length}</span>
          </h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-1.5 sm:grid-cols-[repeat(auto-fill,minmax(132px,1fr))] sm:gap-2">
            {g.entries.map(({ item, index }) => (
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
        </section>
      ))}
    </div>
  );
}
