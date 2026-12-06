export type Mood = "calm" | "dreamy" | "upbeat";

const CHORDS: Record<Mood, number[][]> = {
  calm: [[220, 277.18, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [164.81, 207.65, 246.94]],
  dreamy: [[261.63, 329.63, 392], [220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66]],
  upbeat: [[261.63, 329.63, 392], [196, 246.94, 293.66], [220, 261.63, 329.63], [174.61, 220, 261.63]],
};

/** A soft background pad made in the browser (no audio files needed). */
export class MoodMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: number | undefined;
  private step = 0;

  start(mood: Mood) {
    this.stop();
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.12;
    this.master.connect(this.ctx.destination);
    const len = mood === "upbeat" ? 2.4 : 4;
    const play = () => {
      if (!this.ctx || !this.master) return;
      const chord = CHORDS[mood][this.step % CHORDS[mood].length];
      this.step++;
      const t = this.ctx.currentTime;
      chord.forEach((f, i) => {
        const o = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        o.type = mood === "dreamy" ? "triangle" : "sine";
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.5 / (i + 1.4), t + len * 0.35);
        g.gain.linearRampToValueAtTime(0.0001, t + len + 0.6);
        o.connect(g);
        g.connect(this.master!);
        o.start(t);
        o.stop(t + len + 0.7);
      });
      if (mood === "upbeat") {
        chord.concat(chord[1] * 2).forEach((f, i) => {
          const o = this.ctx!.createOscillator();
          const g = this.ctx!.createGain();
          o.type = "triangle";
          o.frequency.value = f * 2;
          const at = t + i * 0.55;
          g.gain.setValueAtTime(0.0001, at);
          g.gain.linearRampToValueAtTime(0.18, at + 0.04);
          g.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
          o.connect(g);
          g.connect(this.master!);
          o.start(at);
          o.stop(at + 0.55);
        });
      }
    };
    play();
    this.timer = window.setInterval(play, len * 1000);
  }

  stop() {
    window.clearInterval(this.timer);
    if (this.ctx) void this.ctx.close().catch(() => undefined);
    this.ctx = null;
    this.master = null;
    this.step = 0;
  }
}
