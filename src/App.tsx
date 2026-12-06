import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, AppWindow, ChevronRight, Film, FolderOpen, Image as ImageIcon, Loader2, Trash2, UploadCloud, Layers, Heart, Lock } from "lucide-react";
import { clearMediaCache } from "./lib/api";
import { breadcrumbs, formatSize, kindOf, sortItems } from "./lib/format";
import { isConfigured, loadSettings, saveSettings } from "./lib/settings";
import type { Settings, View, VaultItem } from "./lib/types";
import { useLibrary } from "./hooks/useLibrary";
import { useUploads } from "./hooks/useUploads";
import { useDownloads } from "./hooks/useDownloads";
import { DownloadTray } from "./components/DownloadTray";
import { useBackup } from "./hooks/useBackup";
import { BackupCard } from "./components/BackupCard";
import { BackupTray } from "./components/BackupTray";
import { ReportContent } from "./components/ReportContent";
import { ShareModal } from "./components/ShareModal";
import { logActivity } from "./lib/activityLog";
import { Modal } from "./components/ui";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { MemoriesView } from "./components/MemoriesView";
import { MomentPlayer } from "./components/MomentPlayer";
import { CollageModal } from "./components/CollageModal";
import { RemindersCard } from "./components/RemindersCard";
import { buildMoments } from "./lib/memories";
import { remindersOn, syncReminders } from "./lib/reminders";
import { LoginForm } from "./components/LoginForm";
import { useAppLock } from "./hooks/useAppLock";
import { LockScreen } from "./components/LockScreen";
import { LockCard } from "./components/LockCard";
import { useCollections } from "./hooks/useCollections";
import { applyFilters, DEFAULT_FILTERS, typeOptions, type Filters } from "./lib/filters";
import { MobileNav, Sidebar, type AlbumInfo } from "./components/Sidebar";
import { Topbar, type SortMode } from "./components/Topbar";
import { PhotoGrid } from "./components/PhotoGrid";
import { FileList } from "./components/FileList";
import { Viewer } from "./components/Viewer";
import { UploadTray } from "./components/UploadTray";
import { SettingsPanel } from "./components/SettingsPanel";
import { EmptyState, GridSkeleton } from "./components/States";
import { cn } from "./utils/cn";

const VIEW_META: Record<View, { title: string }> = {
  photos: { title: "Photos" },
  videos: { title: "Videos" },
  apps: { title: "Apps" },
  files: { title: "Files" },
  memories: { title: "Memories" },
};

function matchesQuery(it: VaultItem, q: string) {
  return !q || it.name.toLowerCase().includes(q);
}

export default function App() {
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const configured = isConfigured(settings);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [view, setView] = useState<View>("photos");
  const [dir, setDir] = useState("/");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortMode>("newest");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<VaultItem[] | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<{ msg: string; tone: "ok" | "err" } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [collection, setCollection] = useState<string>("all");
  const [albumModal, setAlbumModal] = useState<null | { mode: "add" } | { mode: "new" } | { mode: "rename"; id: string }>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [shareItem, setShareItem] = useState<VaultItem | null>(null);
  const [player, setPlayer] = useState<{ title: string; items: VaultItem[] } | null>(null);
  const [collageItems, setCollageItems] = useState<VaultItem[] | null>(null);
  const [confirmAlbum, setConfirmAlbum] = useState<string | null>(null);
  const cols = useCollections();

  const library = useLibrary(settings, configured);
  const { items } = library;
  const uploads = useUploads(settings, (added: VaultItem[]) => {
    library.addItems(added);
    for (const a of added) logActivity(`Uploaded ${a.name}`);
  });

  const notify = useCallback((msg: string, tone: "ok" | "err" = "ok") => setToast({ msg, tone }), []);
  const lock = useAppLock();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const h = LocalNotifications.addListener("localNotificationActionPerformed", () => setView("memories"));
    return () => {
      void h.then((x) => x.remove());
    };
  }, []);
  const backup = useBackup(settings);
  const downloads = useDownloads(library.client, (m) => notify(m, "err"));

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Reset transient UI when switching views.
  useEffect(() => {
    setSelected(new Set());
    setViewerIndex(null);
    setFilters((f) => (f.type === "all" ? f : { ...f, type: "all" }));
    setCollection("all");
  }, [view]);

  useEffect(() => {
    setSelected(new Set());
  }, [dir]);

  const q = search.trim().toLowerCase();

  const totals = useMemo(() => {
    let bytes = 0;
    let files = 0;
    for (const it of items) {
      if (it.isDir) continue;
      bytes += it.size;
      files++;
    }
    return { bytes, files };
  }, [items]);

  const collectionIds = useMemo(() => {
    if (collection === "all") return null;
    if (collection === "fav") return cols.favs;
    return new Set(cols.albums.find((a) => a.id === collection)?.ids ?? []);
  }, [collection, cols.favs, cols.albums]);
  const mediaAll = useMemo(() => items.filter((it) => it.kind === "image" || it.kind === "video"), [items]);
  const albumCounts = useMemo(() => {
    const present = new Set(mediaAll.map((m) => m.id));
    const out: Record<string, number> = {};
    for (const a of cols.albums) out[a.id] = a.ids.filter((id) => present.has(id)).length;
    return out;
  }, [mediaAll, cols.albums]);
  const albumInfos: AlbumInfo[] = useMemo(() => cols.albums.map((a) => ({ id: a.id, name: a.name, count: albumCounts[a.id] ?? 0 })), [cols.albums, albumCounts]);
  const favCount = useMemo(() => mediaAll.filter((m) => cols.favs.has(m.id)).length, [mediaAll, cols.favs]);

  const media = useMemo(
    () =>
      sortItems(
        applyFilters(
          mediaAll.filter((it) => matchesQuery(it, q) && (!collectionIds || collectionIds.has(it.id))),
          filters
        ),
        sort
      ),
    [mediaAll, q, sort, filters, collectionIds]
  );
  // Photos = pictures only, Videos = videos only. Favorites and albums mix both.
  const photos = useMemo(() => (collectionIds ? media : media.filter((it) => it.kind === "image")), [media, collectionIds]);
  const videos = useMemo(() => media.filter((it) => it.kind === "video"), [media]);
  const apps = useMemo(
    () => sortItems(applyFilters(items.filter((it) => !it.isDir && it.kind === "app" && matchesQuery(it, q)), filters), sort),
    [items, q, sort, filters]
  );
  const fileEntries = useMemo(() => {
    if (q) return sortItems(applyFilters(items.filter((it) => matchesQuery(it, q)), filters), sort);
    const children = items.filter((it) => it.parent === dir);
    const folders = sortItems(children.filter((it) => it.isDir), "name");
    const files = sortItems(applyFilters(children.filter((it) => !it.isDir), filters), sort);
    return [...folders, ...files];
  }, [items, dir, q, sort, filters]);

  useEffect(() => {
    if (library.status === "ready" && remindersOn()) void syncReminders(mediaAll, true);
  }, [library.status, mediaAll]);

  const momentCount = useMemo(() => buildMoments(items).length, [items]);
  const counts: Record<View, number> = useMemo(
    () => ({
      photos: items.filter((it) => it.kind === "image").length,
      videos: items.filter((it) => it.kind === "video").length,
      apps: items.filter((it) => !it.isDir && it.kind === "app").length,
      files: items.filter((it) => !it.isDir && it.kind !== "image" && it.kind !== "video" && it.kind !== "app").length,
      memories: momentCount,
    }),
    [items, momentCount]
  );

  const mediaList = view === "videos" ? videos : photos;
  const viewerItem = viewerIndex !== null ? mediaList[viewerIndex] : undefined;

  const selectedItems = useMemo(() => items.filter((it) => selected.has(it.id)), [items, selected]);

  const openViewer = useCallback((i: number) => setViewerIndex(i), []);
  const toggleSelect = useCallback((id: string) => {
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }, []);

  /* ---------------- Uploads ---------------- */

  const uploadDirFor = (file: File) => {
    if (view === "files") return dir;
    const k = kindOf(file.name);
    if (k === "image" || k === "video") return "/Photos";
    if (k === "app") return "/Apps";
    return "/Files";
  };

  const handleUpload = (files: File[]) => {
    if (!configured) {
      notify("Connect your vault first", "err");
      setSettingsOpen(true);
      return;
    }
    if (files.length === 0) return;
    uploads.enqueue(files.map((file) => ({ file, dir: uploadDirFor(file) })));
    notify(`Uploading ${files.length} file${files.length > 1 ? "s" : ""}`);
  };

  // Keep latest handler reachable from the global drop listener.
  const uploadRef = useRef(handleUpload);
  uploadRef.current = handleUpload;

  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth++;
      setDragging(true);
    };
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const onOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      uploadRef.current(Array.from(e.dataTransfer?.files ?? []));
    };
    window.addEventListener("dragenter", onEnter);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("dragover", onOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onEnter);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("drop", onDrop);
    };
  }, []);

  /* ---------------- Download / delete ---------------- */

  const doDownload = useCallback(
    async (item: VaultItem) => {
      downloads.start([item]);
      logActivity(`Downloaded ${item.name}`);
    },
    [downloads]
  );

  const doDownloadSelected = async () => {
    const files = selectedItems.filter((it) => !it.isDir);
    if (files.length === 0) return notify("Select files to download (folders can't be downloaded)", "err");
    downloads.start(files);
    logActivity(`Downloaded ${files.length} file${files.length > 1 ? "s" : ""}`);
    notify(`Downloading ${files.length} file${files.length > 1 ? "s" : ""}…`);
  };

  const selectedMediaIds = () => selectedItems.filter((it) => it.kind === "image" || it.kind === "video").map((it) => it.id);
  const favSelected = () => {
    const ids = selectedMediaIds();
    if (!ids.length) return;
    const allFav = ids.every((id) => cols.favs.has(id));
    cols.setFavMany(ids, !allFav);
    notify(allFav ? "Removed from favorites" : `Added ${ids.length} to favorites`);
    setSelected(new Set());
  };

  const doDelete = async () => {
    if (!confirm) return;
    setDeleting(true);
    const ids = confirm.map((i) => i.id);
    try {
      await library.client.remove(ids);
      library.removeItems(ids);
      setSelected((prev) => {
        const n = new Set(prev);
        ids.forEach((id) => n.delete(id));
        return n;
      });
      setViewerIndex(null);
      logActivity(`Deleted ${ids.length} item${ids.length > 1 ? "s" : ""}`);
      notify(`Deleted ${ids.length} item${ids.length > 1 ? "s" : ""}`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Delete failed", "err");
    } finally {
      setDeleting(false);
      setConfirm(null);
    }
  };

  const requestDelete = (list: VaultItem[]) => setConfirm(list);

  const saveSettingsHandler = (s: Settings) => {
    saveSettings(s);
    clearMediaCache();
    setSettings(s);
    setSettingsOpen(false);
    notify("Connected to your vault");
  };

  const signOut = () => {
    const cleared = { baseUrl: settings.baseUrl, apiKey: "" };
    saveSettings(cleared);
    clearMediaCache();
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith("vault.lib.v1"))
        .forEach((k) => localStorage.removeItem(k));
    } catch {
      /* ignore */
    }
    setSettings(cleared);
    setSettingsOpen(false);
  };

  /* ---------------- Header copy ---------------- */

  const headerSubtitle = (() => {
    if (view === "memories") return `${momentCount} moment${momentCount === 1 ? "" : "s"}`;
    if (library.status === "scanning" && items.length === 0) return `Indexing… ${library.progress.done} folders scanned`;
    if (library.status === "error") return library.error ?? "Sync failed";
    if (view === "files") {
      if (q) return `${fileEntries.length} results`;
      return `${fileEntries.length} in ${dir === "/" ? "Vault root" : dir}`;
    }
    const list = view === "photos" ? photos : view === "videos" ? videos : apps;
    const bytes = list.reduce((a, b) => a + (b.isDir ? 0 : b.size), 0);
    return `${list.length.toLocaleString()} item${list.length === 1 ? "" : "s"} · ${formatSize(bytes)}`;
  })();

  /* ---------------- Content ---------------- */

  const activeAlbum = cols.albums.find((a) => a.id === collection);
  const albumBar = activeAlbum ? (
    <div className="mb-3 flex items-center gap-2 text-sm">
      <Layers className="h-4 w-4 text-violet-300" />
      <span className="font-semibold text-white">{activeAlbum.name}</span>
      <button onClick={() => setAlbumModal({ mode: "rename", id: activeAlbum.id })} className="rounded-lg px-2 py-1 text-xs text-zinc-400 hover:bg-white/10">
        Rename
      </button>
      <button onClick={() => setConfirmAlbum(activeAlbum.id)} className="rounded-lg px-2 py-1 text-xs text-rose-300/80 hover:bg-white/10">
        Delete album
      </button>
    </div>
  ) : collection === "fav" ? (
    <div className="mb-3 flex items-center gap-2 text-sm text-white">
      <Heart className="h-4 w-4 fill-rose-400 text-rose-400" /> <span className="font-semibold">Favorites</span>
    </div>
  ) : null;

  const renderContent = () => {
    if (library.status === "error" && items.length === 0) {
      return (
        <EmptyState
          icon={AlertTriangle}
          title="Can't reach your vault"
          body={library.error ?? "Check the backend URL and API key in Setup."}
          action={
            <div className="flex gap-2">
              <button onClick={() => library.refresh()} className="rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20">
                Try again
              </button>
              <button onClick={() => setSettingsOpen(true)} className="rounded-xl px-4 py-2 text-sm text-zinc-400 hover:bg-white/5">
                Open setup
              </button>
            </div>
          }
        />
      );
    }

    if (library.status === "scanning" && items.length === 0) {
      return (
        <div className="space-y-6">
          <div className="flex items-center gap-3 text-sm text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-violet-300" />
            Indexing your vault in parallel… {library.progress.done}/{Math.max(library.progress.total, library.progress.done)} folders
          </div>
          <GridSkeleton />
        </div>
      );
    }

    if (view === "memories") {
      return <MemoriesView items={items} client={library.client} onPlay={(title, list) => setPlayer({ title, items: list })} />;
    }

    if (view === "photos" || view === "videos") {
      if (mediaList.length === 0) {
        return (
          <>
            {albumBar}
            <EmptyState
            icon={view === "photos" ? ImageIcon : Film}
            title={q ? "No matches" : view === "photos" ? "No photos yet" : "No videos yet"}
            body={q || collection !== "all" || filters.date !== "any" || filters.size !== "any" || filters.type !== "all" ? "Nothing here with these filters." : "Drop images or videos anywhere on this page to start building your library."}
          />
          </>
        );
      }
      return (
        <>
          {albumBar}
          <PhotoGrid
            items={mediaList}
            client={library.client}
            selected={selected}
            onOpen={openViewer}
            onToggle={toggleSelect}
            favs={cols.favs}
            onFav={cols.toggleFav}
          />
        </>
      );
    }

    if (view === "apps") {
      if (apps.length === 0) {
        return (
          <EmptyState
            icon={AppWindow}
            title={q ? "No matching apps" : "No apps yet"}
            body="APKs, EXEs, DMGs, IPAs and other installers show up here. Upload one and it's ready to download anywhere."
          />
        );
      }
      return (
        <div className="pb-28 md:pb-10">
          <FileList
            items={apps}
            selected={selected}
            favs={cols.favs}
            onOpenFolder={() => undefined}
            onOpenFile={(it) => void doDownload(it)}
            onToggle={toggleSelect}
            onShare={(it) => setShareItem(it)}
            onDownload={doDownload}
            onDelete={(it) => requestDelete([it])}
          />
        </div>
      );
    }

    // Files
    return (
      <div className="space-y-4 pb-28 md:pb-10">
        {!q && (
          <nav className="flex flex-wrap items-center gap-1 text-sm">
            {breadcrumbs(dir).map((b, i, arr) => (
              <span key={b.path} className="flex items-center gap-1">
                <button
                  onClick={() => setDir(b.path)}
                  className={cn(
                    "rounded-lg px-2 py-1 transition",
                    i === arr.length - 1 ? "font-semibold text-white" : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
                  )}
                >
                  {i === 0 ? <FolderOpen className="inline h-4 w-4" /> : b.label}
                </button>
                {i < arr.length - 1 && <ChevronRight className="h-3.5 w-3.5 text-zinc-600" />}
              </span>
            ))}
          </nav>
        )}
        {fileEntries.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title={q ? "No matches" : "This folder is empty"}
            body={q ? `Nothing matches "${search}".` : "Upload files here or drop them anywhere on the page."}
          />
        ) : (
          <FileList
            items={fileEntries}
            selected={selected}
            favs={cols.favs}
            onShare={(it) => setShareItem(it)}
            onOpenFolder={(p) => setDir(p)}
            onOpenFile={(it) => {
              const idx = photos.findIndex((p) => p.id === it.id);
              if (idx >= 0) {
                setView(it.kind === "video" ? "videos" : "photos");
                setViewerIndex(it.kind === "video" ? videos.findIndex((v) => v.id === it.id) : idx);
              } else {
                void doDownload(it);
              }
            }}
            onToggle={toggleSelect}
            onDownload={doDownload}
            onDelete={(it) => requestDelete([it])}
          />
        )}
      </div>
    );
  };

  if (!configured) return <ConnectScreen initial={settings} onSave={saveSettingsHandler} />;

  return (
    <div className="ambient flex h-dvh w-full overflow-hidden text-zinc-100">
      <Sidebar
        view={view}
        onView={setView}
        counts={counts}
        collection={collection}
        onCollection={setCollection}
        favCount={favCount}
        albums={albumInfos}
        onNewAlbum={() => setAlbumModal({ mode: "new" })}
        onRenameAlbum={(id) => setAlbumModal({ mode: "rename", id })}
        onDeleteAlbum={(id) => setConfirmAlbum(id)}
        totalBytes={totals.bytes}
        totalFiles={totals.files}
        configured={configured}
        busy={library.status === "scanning"}
        onRefresh={() => library.refresh()}
        onReport={() => setReportOpen(true)}
        onSettings={() => setSettingsOpen(true)}
      />

      <main className="relative flex min-w-0 flex-1 flex-col">
        <Topbar
          view={view}
          title={VIEW_META[view].title}
          subtitle={headerSubtitle}
          subtitleError={library.status === "error"}
          configured={configured}
          search={search}
          onSearch={setSearch}
          sort={sort}
          onSort={setSort}
          filters={filters}
          onFilters={setFilters}
          typeOpts={typeOptions(view)}
          onUpload={handleUpload}
          onReport={() => setReportOpen(true)}
          onSettings={() => setSettingsOpen(true)}
          selectedCount={selected.size}
          onClearSelection={() => setSelected(new Set())}
          isMediaView={view === "photos" || view === "videos"}
          onFavSelected={favSelected}
          onAlbumSelected={() => setAlbumModal({ mode: "add" })}
          onCollageSelected={
            (view === "photos" || view === "videos") && selectedItems.filter((i) => i.kind === "image").length >= 2 && selectedItems.filter((i) => i.kind === "image").length <= 9
              ? () => setCollageItems(selectedItems.filter((i) => i.kind === "image"))
              : undefined
          }
          onShareSelected={selectedItems.length === 1 && !selectedItems[0].isDir ? () => setShareItem(selectedItems[0]) : undefined}
          onDownloadSelected={doDownloadSelected}
          onDeleteSelected={() => requestDelete(selectedItems)}
          collection={collection}
          onCollection={setCollection}
          albums={albumInfos}
          onNewAlbum={() => setAlbumModal({ mode: "new" })}
        />

        <div className="scroll-thin flex-1 overflow-y-auto px-3 py-4 pb-24 md:px-6 md:py-6 md:pb-6">{renderContent()}</div>
        <MobileNav view={view} onView={setView} />
      </main>

      {viewerItem && viewerIndex !== null && (
        <Viewer
          items={mediaList}
          index={viewerIndex}
          client={library.client}
          onClose={() => setViewerIndex(null)}
          onNavigate={(i) => setViewerIndex(i)}
          onDownload={doDownload}
          onDelete={(it) => requestDelete([it])}
          onShare={(it) => setShareItem(it)}
          isFav={cols.favs.has(viewerItem.id)}
          onFav={cols.toggleFav}
        />
      )}

      <div className="pointer-events-none fixed bottom-24 right-3 z-40 flex w-[min(360px,calc(100vw-1.5rem))] flex-col gap-3 md:bottom-5 md:right-5 [&>*]:pointer-events-auto">
        <BackupTray status={backup.status} />
        <DownloadTray tasks={downloads.tasks} onRetry={downloads.retry} onRemove={downloads.remove} onClear={downloads.clearFinished} />
        <UploadTray tasks={uploads.tasks} onClear={uploads.clearFinished} onRetry={uploads.retry} onCancel={uploads.cancel} />
      </div>

      {/* Drag & drop overlay */}
      {dragging && configured && (
        <div className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center bg-ink-950/95">
          <div className="pop rounded-3xl border-2 border-dashed border-violet-400/60 bg-violet-500/10 px-12 py-10 text-center">
            <UploadCloud className="mx-auto mb-3 h-12 w-12 text-violet-300" />
            <p className="text-lg font-semibold text-white">Drop to upload</p>
            <p className="text-sm text-zinc-400">Photos go to /Photos, apps to /Apps, everything else to /Files</p>
          </div>
        </div>
      )}

      {lock.locked && lock.cfg.enabled && (
        <LockScreen len={lock.cfg.len} showBiometric={lock.cfg.biometric && lock.bioAvailable} onPin={lock.verifyPin} onBiometric={lock.tryBiometric} />
      )}

      {/* Album modals */}
      {albumModal && albumModal.mode === "add" && (
        <Modal onClose={() => setAlbumModal(null)} title="Add to album" subtitle={`${selectedMediaIds().length} selected`} narrow>
          <div className="space-y-2">
            {cols.albums.length === 0 && <p className="text-sm text-zinc-500">No albums yet. Create one below.</p>}
            {cols.albums.map((a) => (
              <button
                key={a.id}
                onClick={() => {
                  cols.addToAlbum(a.id, selectedMediaIds());
                  notify(`Added to ${a.name}`);
                  setAlbumModal(null);
                  setSelected(new Set());
                }}
                className="flex w-full items-center justify-between rounded-xl bg-white/5 px-4 py-3 text-left text-sm text-zinc-100 hover:bg-white/10"
              >
                {a.name}
                <span className="text-xs text-zinc-500">{albumCounts[a.id] ?? 0}</span>
              </button>
            ))}
            <NameForm
              placeholder="New album name"
              cta="Create & add"
              onSubmit={(name) => {
                const id = cols.createAlbum(name, selectedMediaIds());
                setCollection(id);
                notify(`Created ${name}`);
                setAlbumModal(null);
                setSelected(new Set());
              }}
            />
          </div>
        </Modal>
      )}
      {albumModal && albumModal.mode === "new" && (
        <Modal onClose={() => setAlbumModal(null)} title="New album" narrow>
          <NameForm
            placeholder="Album name"
            cta="Create"
            onSubmit={(name) => {
              setCollection(cols.createAlbum(name));
              setAlbumModal(null);
            }}
          />
        </Modal>
      )}
      {albumModal && albumModal.mode === "rename" && (
        <Modal onClose={() => setAlbumModal(null)} title="Rename album" narrow>
          <NameForm
            placeholder="Album name"
            cta="Save"
            initial={cols.albums.find((a) => a.id === albumModal.id)?.name}
            onSubmit={(name) => {
              cols.renameAlbum(albumModal.id, name);
              setAlbumModal(null);
            }}
          />
        </Modal>
      )}
      {confirmAlbum && (
        <Modal onClose={() => setConfirmAlbum(null)} title="Delete album?" subtitle="Your photos stay in the vault" narrow>
          <div className="flex justify-end gap-2">
            <button onClick={() => setConfirmAlbum(null)} className="rounded-xl px-4 py-2 text-sm text-zinc-300 hover:bg-white/5">
              Cancel
            </button>
            <button
              onClick={() => {
                cols.deleteAlbum(confirmAlbum);
                setCollection("all");
                setConfirmAlbum(null);
              }}
              className="rounded-xl bg-rose-500/80 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500"
            >
              Delete album
            </button>
          </div>
        </Modal>
      )}

      {/* Settings modal */}
      {settingsOpen && (
        <Modal onClose={() => setSettingsOpen(false)} title="Setup" subtitle="Connect your terabox-vault-backend">
          <SettingsPanel initial={settings} onSave={saveSettingsHandler} onCancel={() => setSettingsOpen(false)} />
          <BackupCard b={backup} />
          <LockCard lock={lock} />
          <RemindersCard items={mediaAll} native={Capacitor.isNativePlatform()} />
          <button
            onClick={() => {
              setSettingsOpen(false);
              setReportOpen(true);
            }}
            className="mt-4 flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-left hover:bg-white/[0.06]"
          >
            <span>
              <span className="block text-sm font-semibold text-white">Storage report</span>
              <span className="block text-xs text-zinc-500">What uses space · find duplicates</span>
            </span>
            <ChevronRight className="h-4 w-4 text-zinc-500" />
          </button>
          <button onClick={signOut} className="mt-4 w-full rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-200 hover:bg-rose-500/20">
            Sign out
          </button>
        </Modal>
      )}

      {player && (
        <MomentPlayer
          title={player.title}
          items={player.items}
          allItems={items}
          client={library.client}
          onClose={() => setPlayer(null)}
          onCollage={(list) => setCollageItems(list)}
        />
      )}
      {collageItems && (
        <CollageModal
          items={collageItems}
          client={library.client}
          onClose={() => setCollageItems(null)}
          onSave={(file) => {
            uploads.enqueue([{ file, dir: "/Photos" }]);
            setSelected(new Set());
            notify("Saving collage to your vault…");
          }}
        />
      )}

      {reportOpen && (
        <Modal onClose={() => setReportOpen(false)} title="Storage" subtitle={`${totals.files.toLocaleString()} files · ${formatSize(totals.bytes)}`}>
          <ReportContent items={items} onDelete={(list) => requestDelete(list)} notify={notify} />
        </Modal>
      )}

      {shareItem && <ShareModal item={shareItem} client={library.client} onClose={() => setShareItem(null)} notify={notify} />}

      {/* Delete confirmation */}
      {confirm && (
        <Modal
          onClose={() => !deleting && setConfirm(null)}
          title={`Delete ${confirm.length} item${confirm.length > 1 ? "s" : ""}?`}
          subtitle="This removes them from your TeraBox vault."
          zIndex="z-[80]"
          narrow
        >
          <ul className="scroll-thin mb-5 max-h-40 space-y-1 overflow-y-auto rounded-xl bg-black/30 p-3 text-sm text-zinc-300">
            {confirm.slice(0, 50).map((it) => (
              <li key={it.id} className="truncate">
                • {it.name}
              </li>
            ))}
            {confirm.length > 50 && <li className="text-zinc-500">…and {confirm.length - 50} more</li>}
          </ul>
          <div className="flex justify-end gap-2">
            <button onClick={() => setConfirm(null)} disabled={deleting} className="rounded-xl px-4 py-2.5 text-sm text-zinc-400 hover:bg-white/5">
              Cancel
            </button>
            <button
              onClick={doDelete}
              disabled={deleting}
              className="flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-rose-900/30 hover:bg-rose-400 disabled:opacity-60"
            >
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Delete
            </button>
          </div>
        </Modal>
      )}

      {/* Toast */}
      {toast && (
        <div className="pop fixed left-1/2 top-4 z-[90] -translate-x-1/2">
          <div
            className={cn(
              "glass-strong flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium shadow-2xl",
              toast.tone === "err" ? "text-rose-200" : "text-zinc-100"
            )}
          >
            <span className={cn("h-2 w-2 rounded-full", toast.tone === "err" ? "bg-rose-400" : "bg-emerald-400")} />
            {toast.msg}
          </div>
        </div>
      )}
    </div>
  );
}


function NameForm({ placeholder, cta, initial = "", onSubmit }: { placeholder: string; cta: string; initial?: string; onSubmit: (name: string) => void }) {
  const [v, setV] = useState(initial);
  const go = () => v.trim() && onSubmit(v.trim());
  return (
    <div className="flex gap-2 pt-1">
      <input
        autoFocus
        value={v}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && go()}
        placeholder={placeholder}
        className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400/60 focus:outline-none"
      />
      <button
        onClick={go}
        disabled={!v.trim()}
        className="rounded-xl bg-gradient-to-br from-violet-500 to-indigo-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
      >
        {cta}
      </button>
    </div>
  );
}

function ConnectScreen({ initial, onSave }: { initial: Settings; onSave: (s: Settings) => void }) {
  return (
    <main className="ambient grid min-h-dvh place-items-center px-5 py-10">
      <div className="glass pop w-full max-w-sm rounded-3xl p-7 shadow-2xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="gradient-ring mb-4 grid h-14 w-14 place-items-center rounded-2xl shadow-lg shadow-violet-900/40">
            <Lock className="h-6 w-6 text-white" />
          </div>
          <h1 className="brand-text text-2xl font-extrabold tracking-tight">Vault</h1>
          <p className="mt-1 text-sm text-zinc-500">Sign in to open your library.</p>
        </div>
        <LoginForm initial={initial} onSave={onSave} />
      </div>
    </main>
  );
}
