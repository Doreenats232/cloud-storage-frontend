import { useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { Copy, Link as LinkIcon, Loader2, Share2, Trash2 } from "lucide-react";
import type { VaultClient } from "../lib/api";
import { logActivity } from "../lib/activityLog";
import { addLink, forgetLink, linksFor, type ShareLink } from "../lib/shareLinks";
import type { VaultItem } from "../lib/types";
import { cn } from "../utils/cn";
import { btn, Modal } from "./ui";

const HOURS = [1, 6, 24];

function fmt(ms: number): string {
  return new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function ShareModal({
  item,
  client,
  onClose,
  notify,
}: {
  item: VaultItem;
  client: VaultClient;
  onClose: () => void;
  notify: (m: string, tone?: "ok" | "err") => void;
}) {
  const [hours, setHours] = useState(24);
  const [download, setDownload] = useState(false);
  const [busy, setBusy] = useState(false);
  const [latest, setLatest] = useState<string | null>(null);
  const [links, setLinks] = useState<ShareLink[]>(() => linksFor(item.id));

  const create = async () => {
    setBusy(true);
    try {
      const url = await client.signLink(item.path, hours * 3600, download);
      const link = addLink({ fileId: item.id, name: item.name, url, download, expiresAt: Date.now() + hours * 3600_000 });
      setLatest(url);
      setLinks((ls) => [link, ...ls]);
      logActivity(`Created a ${hours} h link for ${item.name}`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not create the link", "err");
    } finally {
      setBusy(false);
    }
  };

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      notify("Link copied");
    } catch {
      notify("Copy failed — select the link manually", "err");
    }
  };

  const send = async (url: string) => {
    try {
      if (Capacitor.isNativePlatform()) await Share.share({ title: item.name, text: item.name, url, dialogTitle: "Share link" });
      else if (navigator.share) await navigator.share({ title: item.name, url });
      else await copy(url);
    } catch {
      /* user closed the sheet */
    }
  };

  return (
    <Modal title="Share link" subtitle={item.name} onClose={onClose} narrow>
      <p className="mb-3 text-sm text-zinc-400">Anyone with the link can open this file until it expires.</p>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {HOURS.map((h) => (
          <button
            key={h}
            onClick={() => setHours(h)}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition",
              hours === h ? "bg-violet-500/20 text-violet-100 ring-violet-400/50" : "text-zinc-400 ring-white/10 hover:text-white"
            )}
          >
            {h === 24 ? "24 hours" : `${h} hour${h > 1 ? "s" : ""}`}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-xs text-zinc-400">
          <input type="checkbox" checked={download} onChange={(e) => setDownload(e.target.checked)} className="accent-violet-500" />
          Force download
        </label>
      </div>
      <button onClick={() => void create()} disabled={busy} className={cn(btn.primary, "w-full")}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LinkIcon className="h-4 w-4" />}
        Create link
      </button>

      {latest && (
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-400/10 p-3 ring-1 ring-emerald-400/20">
          <code className="min-w-0 flex-1 truncate text-xs text-emerald-100">{latest}</code>
          <button onClick={() => void copy(latest)} className={btn.soft}>
            <Copy className="h-4 w-4" /> Copy
          </button>
          <button onClick={() => void send(latest)} className={btn.soft} aria-label="Share">
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      )}

      {links.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">Active links</p>
          <ul className="space-y-2">
            {links.map((l) => (
              <li key={l.id} className="flex items-center gap-2 rounded-xl bg-white/[0.03] px-3 py-2 ring-1 ring-white/5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs text-zinc-300">{l.url}</p>
                  <p className="text-[11px] text-zinc-500">Expires {fmt(l.expiresAt)}</p>
                </div>
                <button onClick={() => void copy(l.url)} className={btn.icon} aria-label="Copy link">
                  <Copy className="h-4 w-4" />
                </button>
                <button
                  onClick={() => {
                    forgetLink(l.id);
                    setLinks((ls) => ls.filter((x) => x.id !== l.id));
                  }}
                  className={cn(btn.icon, "hover:text-rose-300")}
                  aria-label="Forget link"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}
