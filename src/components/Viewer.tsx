import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, FileWarning, Heart, Info, Link as LinkIcon, Loader2, Trash2, X } from "lucide-react";
import { resolveMediaUrl, type VaultClient } from "../lib/api";
import { useMediaUrl } from "../hooks/useMedia";
import { VideoPlayer } from "./VideoPlayer";
import { ZoomableImage } from "./ZoomableImage";
import { formatDate, formatSize, takenOf } from "../lib/format";
import type { VaultItem } from "../lib/types";
import { cn } from "../utils/cn";
import { btn } from "./ui";

interface ViewerProps {
  items: VaultItem[];
  index: number;
  client: VaultClient;
  onClose: () => void;
  onNavigate: (index: number) => void;
  onDownload: (item: VaultItem) => void;
  onDelete: (item: VaultItem) => void;
  onShare: (item: VaultItem) => void;
  isFav: boolean;
  onFav: (id: string) => void;
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wider text-zinc-500">{k}</dt>
      <dd className="mt-0.5 break-all text-zinc-200">{v}</dd>
    </div>
  );
}

export function Viewer({ items, index, client, onClose, onNavigate, onDownload, onDelete, onShare, isFav, onFav }: ViewerProps) {
  const item = items[index];
  const count = items.length;
  const { url, error } = useMediaUrl(client, item.id, true, item.path);
  const [loaded, setLoaded] = useState(false);
  const [info, setInfo] = useState(false);
  const [chrome, setChrome] = useState(true);
  const isVideo = item.kind === "video";

  const prev = () => index > 0 && onNavigate(index - 1);
  const next = () => index < count - 1 && onNavigate(index + 1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const inVideo = e.target instanceof HTMLVideoElement;
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && !inVideo) prev();
      else if (e.key === "ArrowRight" && !inVideo) next();
      else if (e.key === "i") setInfo((v) => !v);
      else if (e.key === "f") onFav(item.id);
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, item.id, count]);

  // Warm up the neighbours so the next/previous photo appears instantly.
  useEffect(() => {
    for (const j of [index + 1, index + 2, index - 1]) {
      const n = items[j];
      if (n && n.kind !== "folder") resolveMediaUrl(client, n.id, n.path).catch(() => undefined);
    }
  }, [index, items, client]);

  useEffect(() => {
    setLoaded(false);
    setChrome(true);
  }, [item.id]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/95" role="dialog" aria-label={item.name}>
      <header
        className={cn(
          "flex items-center gap-1 px-3 py-3 md:gap-2 md:px-4",
          isVideo && "absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-black/80 to-transparent pt-[calc(0.75rem+env(safe-area-inset-top))] transition-opacity duration-200",
          isVideo && !chrome && "pointer-events-none opacity-0"
        )}
      >
        <button onClick={onClose} className={btn.icon} aria-label="Close viewer">
          <X className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1 px-1">
          <p className="truncate text-sm font-semibold text-white">{item.name}</p>
          <p className="text-xs text-zinc-500">
            {index + 1} / {count} · {formatDate(takenOf(item))}
          </p>
        </div>
        <button onClick={() => onFav(item.id)} className={btn.icon} aria-label={isFav ? "Unfavorite" : "Favorite"} title="Favorite (F)">
          <Heart className={cn("h-5 w-5", isFav && "fill-rose-400 text-rose-400")} />
        </button>
        <button onClick={() => onShare(item)} className={btn.icon} aria-label="Share link" title="Share link">
          <LinkIcon className="h-5 w-5" />
        </button>
        <button onClick={() => onDownload(item)} className={btn.icon} aria-label="Download" title="Download">
          <Download className="h-5 w-5" />
        </button>
        <button onClick={() => setInfo((v) => !v)} className={cn(btn.icon, info && "bg-white/10 text-white")} aria-label="Info" title="Info (I)">
          <Info className="h-5 w-5" />
        </button>
        <button onClick={() => onDelete(item)} className={cn(btn.icon, "hover:text-rose-300")} aria-label="Delete" title="Delete">
          <Trash2 className="h-5 w-5" />
        </button>
      </header>

      <div className={cn("relative flex min-h-0 flex-1", isVideo && "absolute inset-0")}>
        <div className={cn("flex min-w-0 flex-1 items-center justify-center overflow-hidden", isVideo ? "p-0" : "p-2 md:p-6")}>
          {!url && !error && (
            <div className="flex flex-col items-center gap-3 text-zinc-400">
              <Loader2 className="h-8 w-8 animate-spin text-violet-300" />
              <span className="text-sm">Loading {item.kind === "video" ? "video" : "photo"}…</span>
            </div>
          )}
          {error && (
            <div className="flex flex-col items-center gap-3 text-center text-rose-300">
              <FileWarning className="h-10 w-10" />
              <p className="max-w-sm text-sm">{error}</p>
              <button onClick={() => onDownload(item)} className={btn.soft}>
                Try download instead
              </button>
            </div>
          )}
          {url && item.kind === "video" && <VideoPlayer key={url} src={url} id={item.id} onChrome={setChrome} />}
          {url && item.kind !== "video" && (
            <ZoomableImage
              src={url}
              alt={item.name}
              loaded={loaded}
              onLoad={() => setLoaded(true)}
              onSwipe={(d) => {
                const n = index + d;
                if (n >= 0 && n < count) onNavigate(n);
              }}
              onClose={onClose}
            />
          )}
        </div>

        {info && (
          <aside className="glass scroll-thin absolute inset-x-3 bottom-3 max-h-[60%] overflow-y-auto rounded-2xl p-4 text-sm md:static md:max-h-none md:w-80 md:shrink-0 md:rounded-none md:border-y-0 md:border-r-0">
            <p className="mb-4 font-semibold text-white">Details</p>
            <dl className="space-y-3 text-zinc-300">
              <Row k="Name" v={item.name} />
              <Row k="Type" v={item.kind === "video" ? "Video" : "Photo"} />
              <Row k="Size" v={formatSize(item.size)} />
              <Row k="Modified" v={formatDate(takenOf(item))} />
              <Row k="Path" v={item.path} />
            </dl>
          </aside>
        )}

        {index > 0 && (
          <button onClick={prev} className="absolute left-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-black/50 p-2.5 text-white ring-1 ring-white/10 hover:bg-black/70 md:block" aria-label="Previous">
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}
        {index < count - 1 && (
          <button
            onClick={next}
            className={cn("absolute top-1/2 hidden -translate-y-1/2 rounded-full bg-black/50 p-2.5 text-white ring-1 ring-white/10 hover:bg-black/70 md:block", info ? "right-2 md:right-[21rem]" : "right-2")}
            aria-label="Next"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>
    </div>
  );
}
