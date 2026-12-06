import { useState } from "react";
import { Bell } from "lucide-react";
import { askNotificationPermission, remindersOn, setRemindersOn, syncReminders } from "../lib/reminders";
import type { VaultItem } from "../lib/types";
import { Switch } from "./BackupCard";

export function RemindersCard({ items, native }: { items: VaultItem[]; native: boolean }) {
  const [on, setOn] = useState(remindersOn);
  const [msg, setMsg] = useState("");
  if (!native) return null;

  const toggle = async (v: boolean) => {
    if (v && !(await askNotificationPermission())) {
      setMsg("Notifications are blocked. Allow them in Android Settings → Apps → Cloud Storage.");
      return;
    }
    setMsg("");
    setRemindersOn(v);
    setOn(v);
    await syncReminders(items, v);
  };

  return (
    <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="mb-1 flex items-center gap-2">
        <Bell className="h-4 w-4 text-violet-300" />
        <h3 className="text-sm font-semibold text-white">Memory reminders</h3>
      </div>
      <Switch on={on} onChange={(v) => void toggle(v)} label="“On this day” notification" hint="At 9:00 AM when you have photos from this date in earlier years" />
      {msg && <p className="text-xs text-rose-300">{msg}</p>}
    </div>
  );
}
