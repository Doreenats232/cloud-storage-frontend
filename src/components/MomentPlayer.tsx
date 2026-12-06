import { useEffect, useMemo, useRef, useState } from "react";
import { LayoutGrid, Music, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import type { VaultClient } from "../lib/api";
import { MoodMusic, type Mood } from "../lib/music";
import type { VaultItem } from "../lib/types";

interface Props {
  title: string;
  items: VaultItem[];
  allItems: VaultItem[];
  client: VaultClient;
  onClose: () => void;
  onCollage: (items: VaultItem[]) => void;
}

const SLIDE_MS = 4200;
const MAX = 150;

/** Full-screen slideshow of a moment with optional background music. */
export function MomentPlayer({ title, items, allItems, client, onClose, onCollage }: Props) {
  const slides = useMemo(() => items.slice(0, MAX), [items]);
  const songs = useMemo(() => allItems.filter((i) => !i.isDir && i.kind === "audio").slice(0, 12), [allItems]);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [music, setMusic] = useState<string>("off");
  const moodRef = useRef<MoodMusic | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cur = slides[idx];

  const go = (d: number) => setIdx((i) => Math.max(0, Math.min(slides.length - 1, i + d)));

  // advance photos on a timer (videos advance when they end)
  useEffect(() => {
    if (!playing || !cur || cur.kind === "video") return;
    const t = window.setTimeout(() => (idx < slides.length - 1 ? setIdx(idx + 1) : setPlaying(false)), SLIDE_MS);
    return () => window.clearTimeout(t);
  }, [idx, playing, cur, slides.length]);

  // warm up the next photo
  useEffect(() => {
    const n = slides[idx + 1];
    if (n && n.kind === "image") new Image().src = client.streamUrl(n.id, n.path);
  }, [idx, slides, client]);

  // background music
  useEffect(() => {
    moodRef.current?.stop();
    audioRef.current?.pause();
    audioRef.current = null;
    if (!playing || music === "off") return;
    if (music === "calm" || music === "dreamy" || music === "upbeat") {
      moodRef.current = moodRef.current ?? new MoodMusic();
      moodRef.current.start(music as Mood);
    } else {
      const song = songs.find((s) => s.id === music);
      if (song) {
        const a = new Audio(client.streamUrl(song.id, song.path));
        a.loop = true;
        a.volume = 0.7;
        void a.play().catch(() => undefined);
        audioRef.current = a;
      }
    }
  }, [music, playing, songs, client]);

  useEffect(
    () => () => {
      moodRef.current?.stop();
      audioRef.current?.pause();
    },
    []
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === " ") setPlaying((p) => !p);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose, slides.length]);

  if (!cur) return null;
  const url = client.streamUrl(cur.id, cur.path);
  const pickForCollage = () => {
    const imgs = slides.filter((s) => s.kind === "image");
    const step = Math.max(1, Math.floor(imgs.length / 6));
    onCollage(imgs.filter((_, i) => i % step === 0).slice(0, 6));
  };

  return (
    <div className="fixed inset-0 z-[75] flex flex-col bg-black">
      <div className="relative min-h-0 flex-1 overflow-hidden" onClick={() => setPlaying((p) => !p)}>
        {cur.kind === "image" ? (
          <img key={cur.id} src={url} alt="" className="kenburns absolute inset-0 h-full w-full object-contain" />
        ) : (
          <video key={cur.id} src={url} autoPlay muted playsInline onEnded={() => (idx < slides.length - 1 ? setIdx(idx + 1) : setPlaying(false))} className="absolute inset-0 h-full w-full object-contain" />
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/80 to-transparent px-4 pb-10 pt-[calc(1rem+env(safe-area-inset-top))]">
          <p className="text-lg font-bold text-white">{title}</p>
          <p className="text-xs text-zinc-300">
            {idx + 1} / {slides.length}
          </p>
        </div>
        {!playing && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-white/20">
              <Play className="h-8 w-8 fill-white text-white" />
            </span>
          </div>
        )}
      </div>

      <div className="h-1 bg-white/10">
        <div className="h-full bg-violet-400 transition-all" style={{ width: `${((idx + 1) / slides.length) * 100}%` }} />
      </div>

      <div className="flex items-center gap-1 bg-black px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
        <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-xl text-zinc-300 hover:bg-white/10" aria-label="Close">
          <X className="h-5 w-5" />
        </button>
        <button onClick={() => go(-1)} className="grid h-10 w-10 place-items-center rounded-xl text-zinc-300 hover:bg-white/10" aria-label="Previous">
          <SkipBack className="h-5 w-5" />
        </button>
        <button onClick={() => setPlaying((p) => !p)} className="grid h-10 w-10 place-items-center rounded-xl text-white hover:bg-white/10" aria-label={playing ? "Pause" : "Play"}>
          {playing ? <Pause className="h-5 w-5 fill-white" /> : <Play className="h-5 w-5 fill-white" />}
        </button>
        <button onClick={() => go(1)} className="grid h-10 w-10 place-items-center rounded-xl text-zinc-300 hover:bg-white/10" aria-label="Next">
          <SkipForward className="h-5 w-5" />
        </button>
        <div className="flex-1" />
        <label className="flex items-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-2 text-xs text-white">
          <Music className="h-4 w-4 text-violet-300" />
          <select value={music} onChange={(e) => setMusic(e.target.value)} className="max-w-[110px] bg-transparent text-xs text-white focus:outline-none [&>option]:bg-ink-850">
            <option value="off">No music</option>
            <option value="calm">Calm</option>
            <option value="dreamy">Dreamy</option>
            <option value="upbeat">Upbeat</option>
            {songs.map((s) => (
              <option key={s.id} value={s.id}>
                ♪ {s.name}
              </option>
            ))}
          </select>
        </label>
        <button onClick={pickForCollage} className="grid h-10 w-10 place-items-center rounded-xl text-zinc-300 hover:bg-white/10" aria-label="Make a collage" title="Make a collage">
          <LayoutGrid className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
