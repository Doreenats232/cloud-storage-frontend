import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { onThisDay } from "./memories";
import type { VaultItem } from "./types";

const KEY = "vault.reminders.v1";
const BASE_ID = 91000;
const DAYS = 14;

export const remindersOn = (): boolean => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};
export const setRemindersOn = (on: boolean) => {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* ignore */
  }
};

export async function askNotificationPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  const cur = await LocalNotifications.checkPermissions();
  if (cur.display === "granted") return true;
  const r = await LocalNotifications.requestPermissions();
  return r.display === "granted";
}

/** Schedule a 9:00 "On this day" notification for each of the next 14 days that has memories. */
export async function syncReminders(items: VaultItem[], on: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    const mine = pending.notifications.filter((n) => n.id >= BASE_ID && n.id < BASE_ID + 100);
    if (mine.length) await LocalNotifications.cancel({ notifications: mine.map((n) => ({ id: n.id })) });
    if (!on || items.length === 0) return;
    const out: { id: number; title: string; body: string; schedule: { at: Date }; extra: { view: string } }[] = [];
    for (let i = 0; i < DAYS; i++) {
      const day = new Date();
      day.setDate(day.getDate() + i);
      day.setHours(9, 0, 0, 0);
      if (day.getTime() <= Date.now()) continue;
      const mem = onThisDay(items, day);
      if (!mem.length) continue;
      const total = mem.reduce((a, m) => a + m.items.length, 0);
      const first = mem[0];
      out.push({
        id: BASE_ID + i,
        title: "On this day",
        body:
          mem.length === 1
            ? `${first.items.length} photo${first.items.length > 1 ? "s" : ""} from ${first.yearsAgo} year${first.yearsAgo > 1 ? "s" : ""} ago`
            : `${total} photos from ${mem.length} different years`,
        schedule: { at: day },
        extra: { view: "memories" },
      });
    }
    if (out.length) await LocalNotifications.schedule({ notifications: out });
  } catch {
    /* notifications unavailable */
  }
}
