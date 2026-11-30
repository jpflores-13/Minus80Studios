import Phaser from 'phaser';
import { announce } from './announce';
import { KIT } from './kitConfig';
import { stepText, TutorialLogic, type InputKind, type TutorialStep } from './tutorialLogic';

// The tutorial overlay: one short prompt, a pulsing pointer, progress dots and a big SKIP button.
// It runs as its own scene on top of the game, so camera zoom and shake never move it.

const storeKey = () => `minus80.${KIT.game}.tutorials`;

function seenList(): string[] {
  try {
    const raw = window.localStorage.getItem(storeKey());
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? (list as string[]) : [];
  } catch {
    return [];
  }
}

export function tutorialSeen(id: string): boolean {
  return seenList().includes(id);
}

export function markTutorialSeen(id: string): void {
  try {
    const list = seenList();
    if (!list.includes(id)) window.localStorage.setItem(storeKey(), JSON.stringify([...list, id]));
  } catch {
    // not saved: the tutorial will simply play again
  }
}

let replayId: string | null = null;

/** "How to Play": makes the next run of this tutorial play even though it has been seen. */
export function requestTutorial(id: string): void {
  replayId = id;
}

/** Should this tutorial play now? True the first time, or after How to Play. */
export function shouldPlayTutorial(id: string): boolean {
  if (replayId === id) {
    replayId = null;
    return true;
  }
  return !tutorialSeen(id);
}

export interface CoachOptions {
  id: string;
  steps: TutorialStep[];
  /** Called when the tutorial ends, by finishing it or skipping. */
  onEnd: (skipped: boolean) => void;
  /** 'top' or 'bottom' edge for the prompt; default bottom. */
  edge?: 'top' | 'bottom';
  /** Distance of the prompt's centre from that edge (px). */
  offset?: number;
  /** Top-right corner of the SKIP button, if the default spot is busy. */
  skipAt?: { x: number; y: number };
}

/** What the player last used, so prompts name the right control. */
let lastInput: InputKind =
  typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
    ? 'touch'
    : 'keys';

export function trackInput(): void {
  window.addEventListener('keydown', () => (lastInput = 'keys'), true);
  window.addEventListener(
    'pointerdown',
    (e) => (lastInput = e.pointerType === 'mouse' ? 'keys' : 'touch'),
    true,
  );
  window.addEventListener('gamepadconnected', () => (lastInput = 'pad'));
}

export class CoachScene extends Phaser.Scene {
  private opts!: CoachOptions;
  private owner!: Phaser.Scene;
  private logic!: TutorialLogic;
  private g!: Phaser.GameObjects.Graphics;
  private pill!: Phaser.GameObjects.Graphics;
  private label!: Phaser.GameObjects.Text;
  private t = 0;
  private shown = '';
  private shownInput: InputKind = 'keys';
  private pop = 0;

  constructor() {
    super('Coach');
  }

  create(data: { owner: Phaser.Scene; opts: CoachOptions }): void {
    this.owner = data.owner;
    this.opts = data.opts;
    this.logic = new TutorialLogic(data.opts.steps);
    this.t = 0;
    this.shown = '';
    this.pop = 0;
    const w = this.scale.width;
    this.g = this.add.graphics().setDepth(1);
    this.pill = this.add.graphics().setDepth(2);
    this.label = this.add
      .text(0, 0, '', {
        fontFamily: KIT.font,
        fontSize: '28px',
        fontStyle: 'bold',
        color: KIT.text,
        align: 'center',
        wordWrap: { width: Math.min(820, w - 120) },
      })
      .setOrigin(0.5)
      .setDepth(3);
    const s = this.opts.skipAt ?? { x: w - 20, y: 78 };
    const skip = this.add
      .text(s.x, s.y, 'SKIP TUTORIAL  ▸▸', {
        fontFamily: KIT.font,
        fontSize: '22px',
        fontStyle: 'bold',
        color: KIT.ink,
        backgroundColor: Phaser.Display.Color.IntegerToColor(KIT.accent).rgba,
        padding: { x: 18, y: 13 },
      })
      .setOrigin(1, 0)
      .setDepth(5)
      .setInteractive({ useHandCursor: true });
    skip.on(
      'pointerdown',
      (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        this.skip();
      },
    );
    this.input.keyboard?.on('keydown-BACKSPACE', () => this.skip());
    this.input.keyboard?.on('keydown-DELETE', () => this.skip());
    announce('Tutorial. Press Backspace or Delete to skip.');
    const stop = () => {
      if (this.scene.isActive()) this.scene.stop();
    };
    this.owner.events.once(Phaser.Scenes.Events.SHUTDOWN, stop);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      this.owner.events.off(Phaser.Scenes.Events.SHUTDOWN, stop),
    );
  }

  private skip(): void {
    if (this.logic.finished) return;
    this.logic.skip();
    this.end();
  }

  private end(): void {
    markTutorialSeen(this.opts.id);
    this.opts.onEnd(this.logic.skipped);
    this.scene.stop();
  }

  override update(_time: number, delta: number): void {
    // Paused game, paused tutorial (the pause menu sits on top).
    const paused = this.owner.scene.isPaused();
    this.cameras.main.setVisible(!paused);
    if (paused) return;
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.pop = Math.max(0, this.pop - dt * 3);
    const result = this.logic.update(dt);
    if (result === 'completed') {
      this.pop = 1;
      KIT.onStep?.();
    }
    if (result === 'finished') return this.end();
    this.draw();
  }

  private draw(): void {
    const step = this.logic.current;
    const w = this.scale.width;
    const h = this.scale.height;
    const g = this.g;
    g.clear();
    if (!step) return;
    const good = this.logic.celebrating > 0;
    const text = good ? '✓' : stepText(step, lastInput);
    if (text !== this.shown || lastInput !== this.shownInput) {
      if (!good) announce(text);
      this.shown = text;
      this.shownInput = lastInput;
      this.label.setText(text);
      this.pop = Math.max(this.pop, 0.6);
    }
    const offset = this.opts.offset ?? 96;
    const y = this.opts.edge === 'top' ? offset : h - offset;
    const scale = KIT.reduced() ? 1 : 1 + this.pop * 0.07;
    this.label.setPosition(w / 2, y).setScale(scale);
    const pw = Math.max(120, this.label.width * scale + 64);
    const ph = this.label.height * scale + 40;
    const p = this.pill;
    p.clear();
    p.fillStyle(0x000000, 0.35).fillRoundedRect(w / 2 - pw / 2 + 4, y - ph / 2 + 6, pw, ph, 22);
    p.fillStyle(KIT.panel, 0.95).fillRoundedRect(w / 2 - pw / 2, y - ph / 2, pw, ph, 22);
    p.lineStyle(4, good ? KIT.good : KIT.accent, 1);
    p.strokeRoundedRect(w / 2 - pw / 2, y - ph / 2, pw, ph, 22);
    const n = this.logic.steps.length;
    for (let i = 0; i < n; i++) {
      const on = i < this.logic.index || (good && i === this.logic.index);
      p.fillStyle(on ? KIT.good : KIT.accent, on ? 1 : i === this.logic.index ? 0.9 : 0.3);
      p.fillCircle(w / 2 + (i - (n - 1) / 2) * 24, y + ph / 2 + 16, i === this.logic.index ? 7 : 5);
    }
    if (good) return;
    const target = step.target?.();
    if (!target) return;
    const pos = target.screen ? target : this.toScreen(target.x, target.y);
    const zoom = target.screen ? 1 : this.owner.cameras.main.zoom;
    const beat = KIT.reduced() ? 0.5 : 0.5 + 0.5 * Math.sin(this.t * 5);
    const r = (target.r ?? 40) * zoom + beat * 8;
    g.lineStyle(5, KIT.accent, 0.95).strokeCircle(pos.x, pos.y, r);
    g.lineStyle(2, 0xffffff, 0.55).strokeCircle(pos.x, pos.y, r + 7);
    // A bouncing arrow on whichever side has room.
    const up = pos.y - r > 120;
    const ay = up ? pos.y - r - 20 - beat * 10 : pos.y + r + 20 + beat * 10;
    const d = up ? -1 : 1;
    g.fillStyle(KIT.accent, 1);
    g.fillTriangle(pos.x, ay, pos.x - 18, ay + d * 26, pos.x + 18, ay + d * 26);
  }

  private toScreen(x: number, y: number): { x: number; y: number } {
    const cam = this.owner.cameras.main;
    return {
      x: cam.x + cam.width / 2 + (x - cam.midPoint.x) * cam.zoom,
      y: cam.y + cam.height / 2 + (y - cam.midPoint.y) * cam.zoom,
    };
  }
}

/** Starts a tutorial over `owner`. Register CoachScene last in the game's scene list. */
export function startCoach(owner: Phaser.Scene, opts: CoachOptions): void {
  if (owner.scene.isActive('Coach')) owner.scene.stop('Coach');
  owner.scene.launch('Coach', { owner, opts });
  owner.scene.bringToTop('Coach');
}
