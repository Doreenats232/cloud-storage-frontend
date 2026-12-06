import { AppWindow, Cloud, Database, FolderOpen, Heart, Image as ImageIcon, Film, Layers, Pencil, Plus, RefreshCw, Settings, Sparkles, Trash2 } from "lucide-react";
import { cn } from "../utils/cn";
import { formatSize } from "../lib/format";
import type { View } from "../lib/types";
import { btn, NavItem } from "./ui";

export interface AlbumInfo {
  id: string;
  name: string;
  count: number;
}

interface SidebarProps {
  view: View;
  onView: (v: View) => void;
  counts: Record<View, number>;
  collection: string;
  onCollection: (c: string) => void;
  favCount: number;
  albums: AlbumInfo[];
  onNewAlbum: () => void;
  onRenameAlbum: (id: string) => void;
  onDeleteAlbum: (id: string) => void;
  totalBytes: number;
  totalFiles: number;
  configured: boolean;
  busy: boolean;
  onRefresh: () => void;
  onReport: () => void;
  onSettings: () => void;
}

export const NAV: { id: View; label: string; icon: typeof ImageIcon }[] = [
  { id: "photos", label: "Photos", icon: ImageIcon },
  { id: "videos", label: "Videos", icon: Film },
  { id: "apps", label: "Apps", icon: AppWindow },
  { id: "files", label: "Files", icon: FolderOpen },
  { id: "memories", label: "Memories", icon: Sparkles },
];

export function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="gradient-ring relative flex h-10 w-10 items-center justify-center rounded-2xl shadow-lg shadow-violet-900/40">
        <Cloud className="h-5 w-5 text-white" strokeWidth={2.4} />
        <Sparkles className="absolute -right-1 -top-1 h-3.5 w-3.5 text-cyan-300" />
      </div>
      <div className="leading-tight">
        <div className="brand-text text-lg font-extrabold tracking-tight">Vault</div>
        <div className="text-[11px] font-medium text-zinc-500">Your personal cloud</div>
      </div>
    </div>
  );
}

export function Sidebar(p: SidebarProps) {
  return (
    <aside className="glass hidden w-64 shrink-0 flex-col border-y-0 border-l-0 md:flex">
      <div className="px-5 py-5">
        <Brand />
      </div>

      <nav className="scroll-thin flex-1 space-y-6 overflow-y-auto px-3 pb-4">
        <div>
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">Library</p>
          {NAV.map((n) => (
            <NavItem
              key={n.id}
              active={p.view === n.id && p.collection === "all"}
              onClick={() => {
                p.onView(n.id);
                p.onCollection("all");
              }}
              icon={n.icon}
              label={n.label}
              count={p.counts[n.id]}
            />
          ))}
        </div>

        {p.configured && (
          <div>
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">Collections</p>
            <NavItem
              active={p.collection === "fav"}
              onClick={() => {
                p.onView("photos");
                p.onCollection("fav");
              }}
              icon={Heart}
              label="Favorites"
              count={p.favCount}
            />
            {p.albums.map((a) => (
              <div key={a.id} className="group relative">
                <NavItem
                  active={p.collection === a.id}
                  onClick={() => {
                    p.onView("photos");
                    p.onCollection(a.id);
                  }}
                  icon={Layers}
                  label={a.name}
                  count={a.count}
                />
                <div className="absolute right-9 top-1/2 hidden -translate-y-1/2 gap-0.5 group-hover:flex">
                  <button onClick={() => p.onRenameAlbum(a.id)} className="grid h-6 w-6 place-items-center rounded-md text-zinc-500 hover:bg-white/10 hover:text-white" aria-label="Rename album">
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button onClick={() => p.onDeleteAlbum(a.id)} className="grid h-6 w-6 place-items-center rounded-md text-zinc-500 hover:bg-white/10 hover:text-rose-300" aria-label="Delete album">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
            <button onClick={p.onNewAlbum} className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-zinc-500 transition hover:bg-white/5 hover:text-zinc-200">
              <Plus className="h-4 w-4" /> New album
            </button>
          </div>
        )}
      </nav>

      <div className="space-y-2 border-t border-white/5 p-3">
        <button onClick={p.onReport} disabled={!p.configured} className="w-full rounded-2xl bg-white/[0.03] p-3 text-left ring-1 ring-white/5 transition hover:bg-white/[0.06] disabled:opacity-50">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Database className="h-3.5 w-3.5" /> Storage
          </div>
          <p className="mt-1 text-sm font-semibold text-white">{formatSize(p.totalBytes)}</p>
          <p className="text-xs text-zinc-500">{p.totalFiles.toLocaleString()} files</p>
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={p.onRefresh} disabled={p.busy} className={cn(btn.ghost, "justify-start")}>
            <RefreshCw className={cn("h-4 w-4", p.busy && "spin-slow")} /> Sync
          </button>
          <button onClick={p.onSettings} className={cn(btn.ghost, "justify-start")}>
            <span className={cn("h-2 w-2 rounded-full", p.configured ? "bg-emerald-400" : "bg-zinc-600")} />
            <Settings className="h-4 w-4" /> Setup
          </button>
        </div>
      </div>
    </aside>
  );
}

export function MobileNav({ view, onView }: { view: View; onView: (v: View) => void }) {
  return (
    <nav className="glass safe-bottom fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-x-0 border-b-0 md:hidden">
      {NAV.map((n) => {
        const active = view === n.id;
        return (
          <button
            key={n.id}
            onClick={() => onView(n.id)}
            className={cn("flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition", active ? "text-white" : "text-zinc-500")}
          >
            <n.icon className={cn("h-5 w-5", active && "text-violet-300")} />
            {n.label}
          </button>
        );
      })}
    </nav>
  );
}
