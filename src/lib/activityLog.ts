export interface ActivityEntry {
  id: number;
  message: string;
  at: number;
}
const KEY = "vault.activity.v1";

export function readActivity(): ActivityEntry[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]") as ActivityEntry[];
  } catch {
    return [];
  }
}

/** Remember what you did in the app (kept on this device, newest first, last 100). */
export function logActivity(message: string) {
  try {
    const list = [{ id: Date.now() + Math.random(), message, at: Date.now() }, ...readActivity()].slice(0, 100);
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

export function relativeTime(ms: number): string {
  const s = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
