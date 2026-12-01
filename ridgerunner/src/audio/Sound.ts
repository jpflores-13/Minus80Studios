import { progress, saveProgress } from '../config/progress';
import { EIGHTH, EIGHTHS_PER_BAR, harp, TUNE } from './tune';

// Plays the tune with Web Audio (a soft flute, a harp and a low drone), so there are no audio files
// to license. Browsers only allow sound after a tap or key press, so it starts on the first one.

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** 'title' plays the melody every time through; 'trail' is softer and lets it rest every other time. */
export type Mood = 'title' | 'trail';

class Music {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private timer: number | undefined;
  private barIndex = 0;
  private nextBar = 0;
  private mood: Mood = 'title';
  private ducked = false;

  /** Call once: waits for the first tap or key press, and stops while the tab is hidden. */
  install(): void {
    const start = () => this.unlock();
    // Touch screens only allow sound once the finger lifts, so listen for that too.
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown'])
      window.addEventListener(type, start, true);
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend();
      else void this.ctx.resume();
    });
  }

  private unlock(): void {
    if (this.ctx) {
      if (this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume();
      return;
    }
    try {
      const ctx = new AudioContext();
      this.ctx = ctx;
      this.out = this.build(ctx);
      this.out.gain.value = 0;
      this.applyVolume(0.4);
      this.nextBar = ctx.currentTime + 0.1;
      this.timer = window.setInterval(() => this.schedule(), 100);
    } catch {
      this.ctx = null;
      window.clearInterval(this.timer);
    }
  }

  /** Everything goes through a gentle low-pass and one soft echo, like a forest clearing. */
  private build(ctx: BaseAudioContext): GainNode {
    const out = ctx.createGain();
    const warm = ctx.createBiquadFilter();
    warm.type = 'lowpass';
    warm.frequency.value = 2600;
    const echo = ctx.createDelay(1);
    echo.delayTime.value = EIGHTH * 1.5;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.28;
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    out.connect(warm);
    warm.connect(ctx.destination);
    warm.connect(echo);
    echo.connect(feedback).connect(echo);
    echo.connect(wet).connect(ctx.destination);
    return out;
  }

  setMood(mood: Mood): void {
    this.mood = mood;
    this.ducked = false;
    this.applyVolume();
  }

  /** Quieter behind the pause menu. */
  duck(on: boolean): void {
    this.ducked = on;
    this.applyVolume();
  }

  toggle(): void {
    saveProgress({ music: !progress().music });
    this.applyVolume();
  }

  nextVolume(): void {
    const v = progress().volume;
    saveProgress({ volume: v >= 1 ? 0 : Math.round((v + 0.1) * 10) / 10 });
    this.applyVolume();
  }

  private applyVolume(glide = 0.25): void {
    if (!this.ctx || !this.out) return;
    const p = progress();
    const level = p.music && !p.muted ? p.volume * (this.ducked ? 0.35 : 1) : 0;
    this.out.gain.setTargetAtTime(level, this.ctx.currentTime, glide);
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.out || ctx.state !== 'running') return;
    if (this.nextBar < ctx.currentTime) this.nextBar = ctx.currentTime + 0.05;
    while (this.nextBar < ctx.currentTime + 0.5) {
      this.playBar(ctx, this.out, this.nextBar, this.barIndex, this.mood);
      this.nextBar += EIGHTHS_PER_BAR * EIGHTH;
      this.barIndex++;
    }
  }

  private playBar(
    ctx: BaseAudioContext,
    out: AudioNode,
    at: number,
    index: number,
    mood: Mood,
  ): void {
    const bar = TUNE[index % TUNE.length]!;
    const pass = Math.floor(index / TUNE.length);
    harp(bar.chord).forEach((m, i) =>
      this.pluck(ctx, out, hz(m), at + i * EIGHTH, i === 0 ? 0.13 : 0.085),
    );
    this.drone(ctx, out, hz(harp(bar.chord)[0]! - 12), at, EIGHTHS_PER_BAR * EIGHTH);
    if (mood === 'trail' && pass % 2 === 1) return;
    let t = at;
    for (const [midi, len] of bar.lead) {
      if (midi) this.flute(ctx, out, hz(midi), t, len * EIGHTH, mood === 'title' ? 0.16 : 0.1);
      t += len * EIGHTH;
    }
  }

  private pluck(ctx: BaseAudioContext, out: AudioNode, f: number, t: number, vol: number): void {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    this.voice(ctx, 'triangle', f, t, 1.15, g);
    g.connect(out);
  }

  private drone(ctx: BaseAudioContext, out: AudioNode, f: number, t: number, dur: number): void {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.1, t + 0.25);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.2);
    this.voice(ctx, 'sine', f, t, dur + 0.25, g);
    g.connect(out);
  }

  private flute(
    ctx: BaseAudioContext,
    out: AudioNode,
    f: number,
    t: number,
    dur: number,
    vol: number,
  ): void {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.05);
    g.gain.setValueAtTime(vol, t + dur * 0.7);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.1);
    const osc = this.voice(ctx, 'triangle', f, t, dur + 0.15, g);
    // long notes get a slow vibrato
    if (dur > EIGHTH * 2) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5;
      const depth = ctx.createGain();
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(f * 0.006, t + dur);
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.15);
    }
    g.connect(out);
  }

  private voice(
    ctx: BaseAudioContext,
    type: OscillatorType,
    f: number,
    t: number,
    dur: number,
    out: AudioNode,
  ): OscillatorNode {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    osc.connect(out);
    osc.start(t);
    osc.stop(t + dur);
    return osc;
  }

  /** Renders the opening to samples, to check loudness without speakers (dev only). */
  async render(bars = TUNE.length): Promise<Float32Array> {
    const ctx = new OfflineAudioContext(1, 44100 * bars * EIGHTHS_PER_BAR * EIGHTH, 44100);
    const out = this.build(ctx);
    for (let i = 0; i < bars; i++)
      this.playBar(ctx, out, 0.05 + i * EIGHTHS_PER_BAR * EIGHTH, i, 'title');
    return (await ctx.startRendering()).getChannelData(0);
  }
}

export const music = new Music();
