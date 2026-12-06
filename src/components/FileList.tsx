import { memo, type ReactNode } from "react";
import { AppWindow, Archive, Check, Download, File as FileGeneric, FileText, Film, Folder, Heart, Image as ImageIcon, Link as LinkIcon, Music, Trash2 } from "lucide-react";
import { cn } from "../utils/cn";
import { formatDate, formatSize } from "../lib/format";
import type { Kind, VaultItem } from "../lib/types";
import { btn } from "./ui";

const KIND_ICON: Record<Kind, typeof Folder> = {
  folder: Folder,
  image: ImageIcon,
  video: Film,
  audio: Music,
  app: AppWindow,
  doc: FileText,
  archive: Archive,
  other: FileGeneric,
};

const KIND_TONE: Record<Kind, string> = {
  folder: "text-amber-300 bg-amber-400/10",
  image: "text-emerald-300 bg-emerald-400/10",
  video: "text-rose-300 bg-rose-400/10",
  audio: "text-pink-300 bg-pink-400/10",
  app: "text-violet-300 bg-violet-400/10",
  doc: "text-sky-300 bg-sky-400/10",
  archive: "text-orange-300 bg-orange-400/10",
  other: "text-zinc-300 bg-white/5",
};

interface ListProps {
  items: VaultItem[];
  selected: Set<string>;
  favs: Set<string>;
  onOpenFolder: (path: string) => void;
  onOpenFile: (item: VaultItem) => void;
  onToggle: (id: string) => void;
  onShare: (item: VaultItem) => void;
  onDownload: (item: VaultItem) => void;
  onDelete: (item: VaultItem) => void;
}

function IconAction({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={cn(btn.icon, "h-8 w-8 opacity-100 md:opacity-0 md:group-hover:opacity-100", danger && "hover:text-rose-300")}
    >
      {children}
    </button>
  );
}

function FileListBase({ items, selected, favs, onOpenFolder, onOpenFile, onToggle, onShare, onDownload, onDelete }: ListProps) {
  return (
    <div className="glass overflow-hidden rounded-2xl">
      <div className="hidden grid-cols-[auto_1fr_110px_150px_auto] gap-4 border-b border-white/5 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 md:grid">
        <span className="w-5" />
        <span>Name</span>
        <span>Size</span>
        <span>Modified</span>
        <span className="w-24" />
      </div>
      <ul className="divide-y divide-white/5">
        {items.map((it) => {
          const Icon = KIND_ICON[it.kind];
          const isSel = selected.has(it.id);
          return (
            <li
              key={it.id}
              className={cn(
                "group [content-visibility:auto] [contain-intrinsic-size:auto_56px] grid grid-cols-[auto_1fr_auto] items-center gap-3 px-3 py-2.5 transition hover:bg-white/[0.03] md:grid-cols-[auto_1fr_110px_150px_auto] md:gap-4 md:px-4",
                isSel && "bg-violet-500/10"
              )}
            >
              <button
                type="button"
                onClick={() => onToggle(it.id)}
                aria-label={isSel ? "Deselect" : "Select"}
                className={cn("grid h-5 w-5 place-items-center rounded-md ring-1 ring-white/20 transition", isSel ? "bg-violet-500 ring-violet-400" : "hover:ring-white/50")}
              >
                {isSel && <Check className="h-3.5 w-3.5 text-white" />}
              </button>

              <button type="button" onClick={() => (it.isDir ? onOpenFolder(it.path) : onOpenFile(it))} className="flex min-w-0 items-center gap-3 text-left">
                <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", KIND_TONE[it.kind])}>
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-zinc-100 group-hover:text-white">{it.name}</span>
                  <span className="block truncate text-xs text-zinc-500 md:hidden">
                    {it.isDir ? "Folder" : formatSize(it.size)} · {formatDate(it.mtime)}
                  </span>
                </span>
                {favs.has(it.id) && <Heart className="h-3.5 w-3.5 shrink-0 fill-rose-400 text-rose-400" />}
              </button>

              <span className="hidden text-sm tabular-nums text-zinc-400 md:block">{it.isDir ? "—" : formatSize(it.size)}</span>
              <span className="hidden text-sm text-zinc-400 md:block">{formatDate(it.mtime)}</span>

              <span className="flex justify-end gap-0.5">
                {!it.isDir && (
                  <>
                    <IconAction label="Share" onClick={() => onShare(it)}>
                      <LinkIcon className="h-4 w-4" />
                    </IconAction>
                    <IconAction label="Download" onClick={() => onDownload(it)}>
                      <Download className="h-4 w-4" />
                    </IconAction>
                  </>
                )}
                <IconAction label="Delete" onClick={() => onDelete(it)} danger>
                  <Trash2 className="h-4 w-4" />
                </IconAction>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export const FileList = memo(FileListBase);
