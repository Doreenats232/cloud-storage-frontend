import { uid } from "./limiter";

export interface ShareLink {
  id: string;
  fileId: string;
  name: string;
  url: string;
  download: boolean;
  expiresAt: number;
  createdAt: number;
}
const KEY = "vault.shares.v1";

function read(): ShareLink[] {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || "[]") as ShareLink[];
    return all.filter((l) => l.expiresAt > Date.now());
  } catch {
    return [];
  }
}
function write(list: ShareLink[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 200)));
  } catch {
    /* ignore */
  }
}

export function linksFor(fileId: string): ShareLink[] {
  return read().filter((l) => l.fileId === fileId);
}
export function addLink(l: Omit<ShareLink, "id" | "createdAt">): ShareLink {
  const link = { ...l, id: uid(), createdAt: Date.now() };
  write([link, ...read()]);
  return link;
}
export function forgetLink(id: string) {
  write(read().filter((l) => l.id !== id));
}
