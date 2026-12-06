import { useRef, useState } from "react";
import { Database, Download, Heart, Layers, LayoutGrid, Link as LinkIcon, Plus, Search, Settings, Trash2, UploadCloud, X } from "lucide-react";
import { cn } from "../utils/cn";
import type { View } from "../lib/types";
import { DEFAULT_FILTERS, DATE_OPTIONS, SIZE_OPTIONS, activeFilterCount, type Filters } from "../lib/filters";
import { btn, Chip, field, Select } from "./ui";
import type { AlbumInfo } from "./Sidebar";

export type SortMode = "newest" | "oldest" | "name" | "size";

const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "name", label: "Name" },
  { value: "size", label: "Largest" },
];

interface TopbarProps {
  view: View;
  title: string;
  subtitle: string;
  subtitleError?: boolean;
  configured: boolean;
  search: string;
  onSearch: (q: string) => void;
  sort: SortMode;
  onSort: (s: SortMode) => void;
  filters: Filters;
  onFilters: (f: Filters) => void;
  typeOpts: { value: Filters["type"]; label: string }[];
  onUpload: (files: File[]) => void;
  onReport: () => void;
  onSettings: () => void;
  selectedCount: number;
  onClearSelection: () => void;
  isMediaView: boolean;
  onFavSelected: () => void;
  onAlbumSelected: () => void;
  onShareSelected?: () => void;
  onCollageSelected?: () => void;
  onDownloadSelected: () => void;
  onDeleteSelected: () => void;
  collection: string;
  onCollection: (c: string) => void;
  albums: AlbumInfo[];
  onNewAlbum: () => void;
}

export function Topbar(p: TopbarProps) {
  const anyRef = useRef<HTMLInputElement>(null);
  const mediaRef = useRef<HTMLInputElement>(null);
  const [menu, setMenu] = useState(false);
  const filtered = activeFilterCount(p.filters) > 0;

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length) p.onUpload(files);
    e.target.value = "";
  };

  return (
    <header className="glass z-20 border-x-0 border-t-0 px-3 pb-3 pt-3 md:px-6 md:pt-5">
      {p.selectedCount > 0 ? (
        <div className="pop flex flex-wrap items-center gap-2">
          <span className="mr-auto flex items-center gap-2 text-sm font-semibold text-white">
            <button onClick={p.onClearSelection} className={btn.icon} aria-label="Clear selection">
              <X className="h-4 w-4" />
            </button>
            {p.selectedCount} selected
          </span>
          {p.isMediaView && (
            <>
              <button onClick={p.onFavSelected} className={btn.soft}>
                <Heart className="h-4 w-4" /> Favorite
              </button>
              <button onClick={p.onAlbumSelected} className={btn.soft}>
                <Layers className="h-4 w-4" /> Album
              </button>
            </>
          )}
          {p.onCollageSelected && (
            <button onClick={p.onCollageSelected} className={btn.soft}>
              <LayoutGrid className="h-4 w-4" /> Collage
            </button>
          )}
          {p.onShareSelected && (
            <button onClick={p.onShareSelected} className={btn.soft}>
              <LinkIcon className="h-4 w-4" /> Share
            </button>
          )}
          <button onClick={p.onDownloadSelected} className={btn.soft}>
            <Download className="h-4 w-4" /> Download
          </button>
          <button onClick={p.onDeleteSelected} className={btn.danger}>
            <Trash2 className="h-4 w-4" /> Delete
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold tracking-tight text-white md:text-xl">{p.title}</h1>
            <p className={cn("truncate text-xs", p.subtitleError ? "text-rose-300" : "text-zinc-500")}>{p.subtitle}</p>
          </div>

          <div className="relative">
            <button onClick={() => setMenu((m) => !m)} disabled={!p.configured} className={cn(btn.primary, "px-3 md:px-4")} title="Upload (or drop files anywhere)">
              <UploadCloud className="h-4 w-4" />
              <span className="hidden sm:inline">Upload</span>
            </button>
            {menu && (
              <>
                <button aria-label="Close menu" className="fixed inset-0 z-30 cursor-default" onClick={() => setMenu(false)} />
                <div className="glass-strong pop absolute right-0 top-full z-40 mt-2 w-48 overflow-hidden rounded-xl py-1 text-sm shadow-2xl shadow-black/50">
                  <button
                    onClick={() => {
                      setMenu(false);
                      mediaRef.current?.click();
                    }}
                    className="block w-full px-4 py-2.5 text-left text-zinc-100 hover:bg-white/10"
                  >
                    Photos &amp; videos
                  </button>
                  <button
                    onClick={() => {
                      setMenu(false);
                      anyRef.current?.click();
                    }}
                    className="block w-full px-4 py-2.5 text-left text-zinc-100 hover:bg-white/10"
                  >
                    Any file
                  </button>
                </div>
              </>
            )}
            <input ref={mediaRef} type="file" multiple accept="image/*,video/*" className="hidden" onChange={pick} />
            <input ref={anyRef} type="file" multiple className="hidden" onChange={pick} />
          </div>

          <button onClick={p.onReport} disabled={!p.configured} className={cn(btn.icon, "md:hidden")} aria-label="Storage">
            <Database className="h-4 w-4" />
          </button>
          <button onClick={p.onSettings} className={cn(btn.icon, "md:hidden")} aria-label="Setup">
            <Settings className="h-4 w-4" />
          </button>
        </div>
      )}

      {p.view !== "memories" && (
      <div className="mt-3 flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            value={p.search}
            onChange={(e) => p.onSearch(e.target.value)}
            placeholder={p.configured ? "Search your vault…" : "Sign in to search"}
            disabled={!p.configured}
            className={cn(field, "py-2 pl-9 pr-9")}
          />
          {p.search && (
            <button onClick={() => p.onSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-500 hover:text-white" aria-label="Clear search">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
      )}

      {p.view !== "memories" && (
      <div className="scroll-thin mt-2.5 flex items-center gap-2 overflow-x-auto pb-0.5">
        {p.typeOpts.length > 0 && <Select value={p.filters.type} onChange={(v) => p.onFilters({ ...p.filters, type: v as Filters["type"] })} options={p.typeOpts} />}
        <Select value={p.filters.date} onChange={(v) => p.onFilters({ ...p.filters, date: v as Filters["date"] })} options={DATE_OPTIONS} />
        <Select value={p.filters.size} onChange={(v) => p.onFilters({ ...p.filters, size: v as Filters["size"] })} options={SIZE_OPTIONS} />
        <Select value={p.sort} onChange={(v) => p.onSort(v as SortMode)} options={SORT_OPTIONS} />
        {filtered && (
          <button onClick={() => p.onFilters(DEFAULT_FILTERS)} className="shrink-0 rounded-full px-2.5 py-1.5 text-xs text-violet-300 hover:bg-violet-500/10">
            Reset
          </button>
        )}
      </div>
      )}

      {p.isMediaView && p.configured && (
        <div className="scroll-thin mt-2.5 flex items-center gap-2 overflow-x-auto md:hidden">
          <Chip active={p.collection === "all"} onClick={() => p.onCollection("all")}>
            All
          </Chip>
          <Chip active={p.collection === "fav"} onClick={() => p.onCollection("fav")}>
            <Heart className="h-3 w-3" /> Favorites
          </Chip>
          {p.albums.map((a) => (
            <Chip key={a.id} active={p.collection === a.id} onClick={() => p.onCollection(a.id)}>
              {a.name}
            </Chip>
          ))}
          <Chip onClick={p.onNewAlbum}>
            <Plus className="h-3 w-3" /> Album
          </Chip>
        </div>
      )}
    </header>
  );
}
