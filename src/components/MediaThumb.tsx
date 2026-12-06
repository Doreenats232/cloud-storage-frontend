import { memo } from "react";
import { Check, FileWarning, Film, Heart, Play } from "lucide-react";
import type { VaultClient } from "../lib/api";
import { useThumb } from "../hooks/useThumb";
import { cn } from "../utils/cn";
import type { VaultItem } from "../lib/types";

interface MediaThumbProps {
  item: VaultItem;
  index: number;
  client: VaultClient;
  selected: boolean;
  selectActive: boolean;
  fav: boolean;
  onFav: (id: string) => void;
  onOpen: (index: number) => void;
  onToggle: (id: string) => void;
}

/** One square tile in the photo/video grid. Videos are a light placeholder (no network). */
function MediaThumbBase({ item, index, client, selected, selectActive, fav, onFav, onOpen, onToggle }: MediaThumbProps) {
  const isVideo = item.kind === "video";
  const { src, failed, setThumbBad, setFailed, setSrc } = useThumb(item, client);

  return (
    <div
      onClick={() => (selectActive ? onToggle(item.id) : onOpen(index))}
      className={cn(
        "tile group relative aspect-square cursor-pointer overflow-hidden rounded-xl bg-white/[0.04] ring-1 ring-white/5 transition",
        selected && "ring-2 ring-violet-400"
      )}
    >
      {src ? (
        <img
          src={src}
          alt=""
          decoding="async"
          onError={() => {
            if (src === item.thumb) {
              setThumbBad(true);
              setSrc(null);
            } else setFailed(true);
          }}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : isVideo ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-violet-900/40 to-ink-900 text-violet-200/80">
          <Film className="h-8 w-8" />
          <span className="max-w-[85%] truncate text-[10px] text-zinc-400">{item.name}</span>
        </div>
      ) : failed ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-gradient-to-br from-rose-500/10 to-zinc-900 text-rose-300/70">
          <FileWarning className="h-6 w-6" />
          <span className="text-[10px]">Preview failed</span>
        </div>
      ) : (
        <div className="skeleton absolute inset-0" />
      )}

      <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-6 text-left text-[11px] text-zinc-200">
        {item.name}
      </span>

      {isVideo && (
        <div className="pointer-events-none absolute right-2 bottom-7 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">
          <Play className="h-2.5 w-2.5 fill-white" /> Video
        </div>
      )}

      {(fav || selectActive) && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onFav(item.id);
          }}
          aria-label={fav ? "Remove favorite" : "Favorite"}
          className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/50"
        >
          <Heart className={cn("h-3.5 w-3.5", fav ? "fill-rose-500 text-rose-500" : "text-white/80")} />
        </button>
      )}

      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggle(item.id);
        }}
        aria-label={selected ? "Deselect" : "Select"}
        className={cn(
          "absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border-2",
          selected
            ? "border-violet-400 bg-violet-500 text-white opacity-100"
            : "border-white/80 bg-black/50 text-transparent opacity-0 group-hover:opacity-100",
          selectActive && !selected && "opacity-100"
        )}
      >
        <Check className="h-3.5 w-3.5" strokeWidth={3} />
      </button>
    </div>
  );
}

export const MediaThumb = memo(MediaThumbBase);
