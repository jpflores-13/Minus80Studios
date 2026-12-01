import Phaser from 'phaser';
import { music } from '../audio/Sound';
import { PALETTE, ZOOM } from '../config/gameConfig';
import { progress } from '../config/progress';
import { getLevel } from '../levels';
import { MOSS_ORIGIN_X, RAISE_FRAMES, WALK_FRAMES } from '../render/art';
import { halo } from '../render/backdrop';
import { paintValley } from '../render/valley';
import { generateLevel } from '../systems/procedural';
import {
  createGame,
  defending,
  denCentre,
  denPhase,
  PREDATORS,
  stepGame,
  TUNING,
  type GameEvent,
  type GameState,
  type Input,
} from '../systems/game';
import { tileAt, TILE } from '../systems/network';
import { announce } from '../ui/announce';
import { shouldPlayTutorial, startCoach } from '../ui/Coach';
import { bob, burst, light, lightShafts, motes, ring, shake } from '../ui/fx';

/** Drag input (the HUD draws the stick) and the HUD's TAIL button. */
export const touchInput = {
  dx: 0,
  dy: 0,
  defend: false,
  stick: null as { id: number; x: number; y: number } | null,
};

const STEP = 1 / 60;

// One level (or one Beyond the Divide run). Rules live in systems/game.ts; this draws the
// landscape and Moss, and turns step events into sound, motion and announcements.
export class LevelScene extends Phaser.Scene {
  state!: GameState;
  levelId = 'level-1';
  beyond = false;
  private acc = 0;
  private flowFx!: Phaser.GameObjects.Graphics;
  private neighbour!: Phaser.GameObjects.Image;
  /** The tutorial is running: the clock and the dens wait. */
  teaching = false;
  private moss!: Phaser.GameObjects.Image;
  private rainFx!: Phaser.GameObjects.Graphics;
  private haloFx!: Phaser.GameObjects.Graphics;
  private destMarker!: Phaser.GameObjects.Graphics;
  private denFx!: Phaser.GameObjects.Graphics;
  /** A "!" over each den while it's rearing up, so the warning isn't colour or motion alone. */
  private denAlerts: Phaser.GameObjects.Text[] = [];
  private keys: Record<string, Phaser.Input.Keyboard.Key> = {};
  /** Set by a tail-raise key press, consumed by the next game step. */
  private defendPressed = false;
  private tailFx!: Phaser.GameObjects.Graphics;
  private lastRipple = 0;
  private ended = false;

  constructor() {
    super('Level');
  }

  create(data: { levelId?: string; beyond?: boolean }): void {
    this.beyond = data.beyond ?? false;
    this.levelId = this.beyond ? 'beyond' : (data.levelId ?? 'level-1');
    const level = this.beyond
      ? generateLevel(Math.floor(Math.random() * 1e6), progress().best['beyond']?.stars ?? 1)
      : getLevel(this.levelId);
    this.state = createGame(level, progress().easyMode);
    this.acc = 0;
    this.teaching = false;
    this.lastRipple = 0;
    Object.assign(touchInput, { dx: 0, dy: 0, defend: false, stick: null });
    this.ended = false;
    this.defendPressed = false;
    const s = this.state;
    const cam = this.cameras.main;
    cam
      .setBackgroundColor(PALETTE.ink)
      .setZoom(ZOOM)
      .setBounds(0, 0, s.land.cols * TILE, s.land.rows * TILE);

    paintValley(this, s.land, level.biome, level.number * 31 + 5);
    this.flowFx = this.add.graphics().setDepth(1);
    const goal = {
      x: s.land.destination.tx * TILE + TILE / 2,
      y: s.land.destination.ty * TILE + TILE / 2,
    };
    light(this, goal.x, goal.y, PALETTE.gold, 90, 0.55).setDepth(1);
    this.neighbour = this.add
      .image(goal.x, goal.y, 'moss-0')
      .setTint(0xffd98a)
      .setDepth(3)
      .setRotation(Math.PI);
    bob(this, this.neighbour, 4, 900);
    lightShafts(this, 0xfff0b8, 4, 0.08, this.scale.height, 6);
    motes(this, {
      color: [PALETTE.gold, 0xf5ffd0],
      count: 60,
      scale: [0.1, 0.3],
      area: { x: 0, y: 0, w: s.land.cols * TILE, h: s.land.rows * TILE },
      depth: 5,
    });
    this.destMarker = this.add.graphics().setDepth(1);
    this.denFx = this.add.graphics().setDepth(2);
    this.denAlerts = s.land.dens.map((_, i) => {
      const c = denCentre(s, i);
      return this.add
        .text(c.x, c.y - 22, '!', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '30px',
          fontStyle: 'bold',
          color: PALETTE.textTerracotta,
          stroke: '#14201a',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(6)
        .setVisible(false);
    });
    this.haloFx = this.add.graphics().setDepth(3);
    this.moss = this.add
      .image(s.moss.x, s.moss.y, 'moss-0')
      .setDepth(4)
      .setOrigin(MOSS_ORIGIN_X, 0.5)
      .setScale(1.3);
    this.tailFx = this.add.graphics().setDepth(5);
    this.rainFx = this.add.graphics().setDepth(7).setScrollFactor(0);
    cam.startFollow(this.moss, true, 0.12, 0.12);

    const kb = this.input.keyboard;
    if (kb) {
      const K = Phaser.Input.Keyboard.KeyCodes;
      for (const [n, c] of Object.entries({
        left: K.LEFT,
        right: K.RIGHT,
        up: K.UP,
        down: K.DOWN,
        a: K.A,
        d: K.D,
        w: K.W,
        s: K.S,
      }))
        this.keys[n] = kb.addKey(c, true);
      kb.on('keydown-SPACE', () => (this.defendPressed = true));
      kb.on('keydown-E', () => (this.defendPressed = true));
      kb.on('keydown-ESC', () => this.pause());
      kb.on('keydown-P', () => this.pause());
      kb.on('keydown-R', () => this.scene.restart({ levelId: this.levelId, beyond: this.beyond }));
    }
    // One finger (or the mouse) steers; the others stay free for TAIL.
    this.input.addPointer(2);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!touchInput.stick && p.x < this.scale.width * 0.7)
        touchInput.stick = { id: p.id, x: p.x, y: p.y };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const stick = touchInput.stick;
      if (!stick || stick.id !== p.id || !p.isDown) return;
      const dx = p.x - stick.x;
      const dy = p.y - stick.y;
      const d = Math.hypot(dx, dy);
      touchInput.dx = d > 8 ? dx / Math.max(50, d) : 0;
      touchInput.dy = d > 8 ? dy / Math.max(50, d) : 0;
    });
    const release = (p: Phaser.Input.Pointer) => {
      if (touchInput.stick?.id !== p.id) return;
      Object.assign(touchInput, { dx: 0, dy: 0, stick: null });
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    this.scene.launch('Hud', { level: this });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scene.stop('Hud');
      this.input.keyboard?.removeAllListeners();
    });
    music.setMood('trail');
    this.maybeTutorial();
    const denNote = s.land.dens.length
      ? ' Predators strike in a steady rhythm: wait for one to settle, then slip past. Press SPACE or E to raise your tail and fend off a strike.'
      : '';
    announce(
      `${level.name}. ${level.intro.join(' ')} Move with the arrow keys, WASD, or drag. Reach the destination without running dry.${denNote}`,
    );
  }

  get reducedMotion(): boolean {
    return progress().reducedEffects;
  }

  pause(): void {
    if (this.state.status !== 'playing') return;
    this.scene.pause();
    this.scene.launch('Pause', { levelId: this.levelId, beyond: this.beyond });
  }

  /** Level 1: move, drink, follow the stream. First level with predators: the tail raise.
   * The clock and the dens wait, and Moss cannot dry out. */
  private maybeTutorial(): void {
    const s = this.state;
    const lesson = this.beyond
      ? null
      : this.levelId === 'level-1'
        ? 'basics'
        : s.land.dens.length
          ? 'tail'
          : null;
    if (!lesson || !shouldPlayTutorial(lesson)) return;
    this.teaching = true;
    const from = { x: s.moss.x, y: s.moss.y };
    let wet = 0;
    const water = () => {
      let best: { x: number; y: number; r: number } | null = null;
      let near = Infinity;
      s.land.tiles.forEach((t, i) => {
        if (t !== 'stream') return;
        const x = (i % s.land.cols) * TILE + TILE / 2;
        const y = Math.floor(i / s.land.cols) * TILE + TILE / 2;
        const d = Math.hypot(x - s.moss.x, y - s.moss.y);
        if (d > 70 && d < near) {
          near = d;
          best = { x, y, r: 18 };
        }
      });
      return best;
    };
    const steps =
      lesson === 'basics'
        ? [
            {
              text: { touch: 'Drag to walk', keys: 'Walk: arrows or WASD', pad: 'Walk: stick' },
              done: () => Math.hypot(s.moss.x - from.x, s.moss.y - from.y) > 36,
            },
            {
              text: 'Water refills you. Land dries you out',
              target: () => ({ x: 170, y: 42, r: 30, screen: true }),
              done: () => {
                const onWater = tileAt(
                  s.land,
                  Math.floor(s.moss.x / TILE),
                  Math.floor(s.moss.y / TILE),
                );
                wet += onWater === 'stream' ? 1 : 0;
                return wet > 60;
              },
            },
            {
              text: 'Follow the stream',
              target: water,
              done: () => s.distanceStream > 260,
            },
          ]
        : [
            {
              text: {
                touch: 'Tap TAIL to scare predators',
                keys: 'SPACE: scare predators',
                pad: 'A: scare predators',
              },
              done: () => defending(s),
            },
            {
              text: 'Use it when you see "!"',
              done: () => s.defence.timer <= 0 && s.defence.cooldown < 2.4,
            },
          ];
    startCoach(this, {
      id: lesson,
      steps,
      skipAt: { x: this.scale.width - 20, y: 96 },
      onEnd: () => {
        this.teaching = false;
        this.resetRun();
        this.events.emit('banner');
      },
    });
  }

  private resetRun(): void {
    this.state.time = 0;
    this.state.moisture = Math.max(this.state.moisture, 70);
  }

  private readInput(): Input {
    const k = (n: string) => this.keys[n]?.isDown === true;
    let dx = (k('right') || k('d') ? 1 : 0) - (k('left') || k('a') ? 1 : 0) + touchInput.dx;
    let dy = (k('down') || k('s') ? 1 : 0) - (k('up') || k('w') ? 1 : 0) + touchInput.dy;
    const pad = this.input.gamepad?.pad1;
    if (pad) {
      if (Math.abs(pad.leftStick.x) > 0.2) dx = pad.leftStick.x;
      if (Math.abs(pad.leftStick.y) > 0.2) dy = pad.leftStick.y;
      if (pad.left) dx = -1;
      if (pad.right) dx = 1;
      if (pad.up) dy = -1;
      if (pad.down) dy = 1;
    }
    const defend = this.defendPressed || touchInput.defend || pad?.A === true;
    this.defendPressed = false;
    touchInput.defend = false;
    return { dx, dy, defend };
  }

  override update(time: number, delta: number): void {
    const s = this.state;
    const reduced = progress().reducedEffects;
    if (s.status === 'playing') {
      this.acc += Math.min(delta, 100) / 1000;
      const input = this.readInput();
      while (this.acc >= STEP && s.status === 'playing') {
        this.acc -= STEP;
        this.handle(stepGame(s, input, STEP));
        if (this.teaching) this.resetRun();
        input.defend = false; // a press counts once, not once per sub-step
      }
    } else if (!this.ended) {
      this.ended = true;
      this.time.delayedCall(1200, () =>
        this.scene.start('Results', { levelId: this.levelId, beyond: this.beyond, state: s }),
      );
    }

    this.drawFlow(time, reduced);
    this.moss
      .setPosition(s.moss.x, s.moss.y)
      .setRotation(
        reduced
          ? s.moss.heading
          : Phaser.Math.Angle.RotateTo(this.moss.rotation, s.moss.heading, 0.2),
      )
      .setTexture(this.mossTexture(time, reduced));

    this.haloFx.clear();
    if (!reduced)
      halo(this.haloFx, s.moss.x, s.moss.y, 46 + Math.sin(time / 260) * 4, PALETTE.gold);
    this.drawTail(time, reduced);

    // wet footprints: ripples while swimming
    const onWater =
      tileAt(s.land, Math.floor(s.moss.x / TILE), Math.floor(s.moss.y / TILE)) === 'stream';
    if (onWater && s.moss.moving && time - this.lastRipple > 320) {
      this.lastRipple = time;
      if (!reduced) ring(this, s.moss.x, s.moss.y, 0xd8f4f8, 16, 2);
    }

    this.destMarker.clear();
    const pulse = reduced ? 26 : 26 + Math.sin(time / 220) * 4;
    const dest = s.land.destination;
    this.destMarker
      .lineStyle(2, PALETTE.gold, 0.9)
      .strokeCircle(dest.tx * TILE + TILE / 2, dest.ty * TILE + TILE / 2, pulse);

    this.drawDens(time, reduced);

    this.rainFx.clear();
    if (s.raining && !reduced) {
      const { width, height } = this.scale;
      this.rainFx.fillStyle(0x1c3444, 0.28).fillRect(-width, -height, width * 3, height * 3);
      this.rainFx.lineStyle(2, 0xcfeaf4, 0.45);
      for (let i = 0; i < 110; i++) {
        const x = (i * 97 + time / 6) % width;
        const y = (i * 53 + time * 0.9) % height;
        this.rainFx.lineBetween(x, y, x - 3, y + 16);
      }
      const view = this.cameras.main.worldView;
      for (let i = 0; i < 14; i++) {
        const t = ((time / 700 + i * 0.37) % 1) * 1;
        const n = Math.floor(time / 700 + i * 0.37) * 31 + i * 71;
        this.haloFx
          .lineStyle(1, 0xd8f4f8, 0.6 * (1 - t))
          .strokeEllipse(
            view.x + ((n * 137) % view.width),
            view.y + ((n * 83) % view.height),
            14 * t,
            8 * t,
          );
      }
    }
  }

  /** Glints sliding down the streams. */
  private drawFlow(time: number, reduced: boolean): void {
    const g = this.flowFx.clear();
    const { land } = this.state;
    const view = this.cameras.main.worldView;
    const x0 = Math.max(0, Math.floor(view.x / TILE));
    const y0 = Math.max(0, Math.floor(view.y / TILE));
    const x1 = Math.min(land.cols - 1, Math.ceil(view.right / TILE));
    const y1 = Math.min(land.rows - 1, Math.ceil(view.bottom / TILE));
    for (let ty = y0; ty <= y1; ty++)
      for (let tx = x0; tx <= x1; tx++) {
        if (tileAt(land, tx, ty) !== 'stream') continue;
        const across =
          tileAt(land, tx + 1, ty) === 'stream' || tileAt(land, tx - 1, ty) === 'stream';
        for (let k = 0; k < 2; k++) {
          const seed = tx * 13 + ty * 29 + k * 17;
          const t = reduced ? (seed % 10) / 10 : (time / 1500 + seed * 0.137) % 1;
          const along = t * TILE;
          const off = 9 + ((seed * 7) % 14);
          g.lineStyle(1.4, 0xe6fafc, 0.6 * Math.sin(t * Math.PI));
          if (across)
            g.lineBetween(
              tx * TILE + along - 4,
              ty * TILE + off,
              tx * TILE + along + 4,
              ty * TILE + off,
            );
          else
            g.lineBetween(
              tx * TILE + off,
              ty * TILE + along - 4,
              tx * TILE + off,
              ty * TILE + along + 4,
            );
        }
      }
  }

  /** A ring while the tail is raised, so the pose reads without relying on colour. */
  private drawTail(time: number, reduced: boolean): void {
    const s = this.state;
    const g = this.tailFx.clear();
    if (!defending(s)) return;
    // the lifted tail's shadow, on the ground behind
    const back = this.moss.rotation + Math.PI;
    this.haloFx
      .fillStyle(0x000000, 0.28)
      .fillEllipse(s.moss.x + Math.cos(back) * 24 + 5, s.moss.y + Math.sin(back) * 24 + 9, 24, 12);
    const r = 34 + (reduced ? 0 : Math.sin(time / 70) * 2);
    g.lineStyle(2.5, PALETTE.gold, 0.9).strokeCircle(s.moss.x, s.moss.y, r);
  }

  /** The walk cycle follows the distance covered, so feet and tail never slide; at rest the tail
   * settles into a slow sway. */
  private mossTexture(time: number, reduced: boolean): string {
    const s = this.state;
    if (defending(s)) {
      const t = 1 - s.defence.timer / TUNING.defendSeconds;
      const i = reduced ? Math.floor(RAISE_FRAMES / 3) : Math.floor(t * RAISE_FRAMES);
      return `moss-raise-${Math.min(RAISE_FRAMES - 1, i)}`;
    }
    if (reduced) return 'moss-0';
    const walked = s.distanceStream + s.distanceOverland;
    const i = Math.floor((s.moss.moving ? walked / 4 : walked / 4 + time / 260) % WALK_FRAMES);
    return `moss-${i}`;
  }

  /** Each den: its reach is always faintly outlined (like the length of a chain), it shows a
   * "!" while warning, and the strike fills the reach and shoots the head out toward Moss.
   * A garter snake coils on a dark burrow; a giant salamander is a mottled shape under the
   * water with only its eyes showing until it lunges. */
  private drawDens(time: number, reduced: boolean): void {
    const s = this.state;
    const g = this.denFx.clear();
    s.land.dens.forEach((den, i) => {
      const c = denCentre(s, i);
      const { phase, into } = denPhase(s, i);
      const reach = PREDATORS[den.kind].reach;
      const giant = den.kind === 'giant';
      const body = giant ? 0x4a3a2e : 0x3a4a2a;
      const mark = giant ? 0x8a7a5a : 0xd8c25a;
      g.lineStyle(1, PALETTE.terracotta, phase === 'rest' ? 0.35 : 0.9);
      g.strokeCircle(c.x, c.y, reach);
      if (phase === 'warn')
        g.fillStyle(0xffb25c, 0.16 + (reduced ? 0 : Math.sin(time / 60) * 0.06)).fillCircle(
          c.x,
          c.y,
          reach,
        );
      const lift = phase === 'warn' ? 3 + (reduced ? 0 : Math.sin(time / 50) * 1.5) : 0;
      if (giant) {
        // a broad mottled body just under the surface, seen from above
        g.fillStyle(0x0a2230, 0.5).fillEllipse(c.x, c.y + 3, 46, 26);
        g.fillStyle(body, phase === 'rest' ? 0.6 : 0.95);
        g.fillEllipse(c.x, c.y, 38, 19);
        g.fillEllipse(c.x - 20, c.y + 2, 18, 8);
        for (const [lx, ly] of [
          [-9, -10],
          [9, -10],
          [-9, 10],
          [9, 10],
        ] as const)
          g.fillCircle(c.x + lx, c.y + ly, 3.4);
        g.fillStyle(mark, 0.7);
        for (const [mx, my, mr] of [
          [-12, -2, 2.2],
          [-6, 4, 2.6],
          [0, -4, 2.4],
          [6, 3, 2.2],
          [11, -2, 1.8],
        ] as const)
          g.fillCircle(c.x + mx, c.y + my, mr);
        if (phase === 'warn' && !reduced)
          for (let b = 0; b < 4; b++)
            g.lineStyle(1.4, PALETTE.cream, 0.8).strokeCircle(
              c.x - 12 + b * 8,
              c.y - 12 - ((time / 12 + b * 7) % 12),
              2.4,
            );
      } else {
        // a burrow mouth, with the snake coiled in it
        g.fillStyle(0x4b3320, 1).fillCircle(c.x, c.y, 19);
        g.fillStyle(0x0d0906, 1).fillCircle(c.x, c.y, 15);
        for (const [rr, ry] of [
          [11, 0],
          [7, 1],
          [3.2, 2],
        ] as const) {
          g.lineStyle(5.4, body, 1).strokeCircle(c.x, c.y - lift * (1 - rr / 14) + ry, rr);
          g.lineStyle(1.4, mark, 0.95).strokeCircle(c.x, c.y - lift * (1 - rr / 14) + ry, rr);
        }
      }
      const alert = this.denAlerts[i];
      alert?.setVisible(phase === 'warn');
      if (phase === 'warn' && alert && !reduced) alert.setScale(1 + Math.sin(into * 14) * 0.12);
      let hx = giant ? c.x + 12 : c.x + 2;
      let hy = giant ? c.y - 2 : c.y - 9 - lift * 2;
      const deterred = s.time < (s.denDeterredUntil[i] ?? -1);
      if (phase === 'strike') {
        g.fillStyle(0xff6a3c, deterred ? 0.1 : 0.3).fillCircle(c.x, c.y, reach);
        const a = Math.atan2(s.moss.y - c.y, s.moss.x - c.x);
        const out = Math.min(1, into / 0.12) * reach * (deterred ? 0.45 : 1);
        hx = c.x + Math.cos(a) * out;
        hy = c.y + Math.sin(a) * out;
        g.lineStyle(giant ? 10 : 6, body, 1).lineBetween(c.x, c.y, hx, hy);
        g.lineStyle(1.5, mark, 0.9).lineBetween(c.x, c.y, hx, hy);
      }
      g.fillStyle(body, 1).fillEllipse(hx, hy, giant ? 22 : 13, giant ? 17 : 10);
      g.fillStyle(mark, 0.8).fillEllipse(hx, hy + 1, giant ? 9 : 5, 2);
      g.fillStyle(PALETTE.cream, 1).fillCircle(hx + (giant ? 5 : 3), hy - 2.5, giant ? 2.6 : 1.9);
      g.fillStyle(PALETTE.cream, 1).fillCircle(hx - (giant ? 5 : 3), hy - 2.5, giant ? 2.6 : 1.9);
      g.fillStyle(0x0d0906, 1)
        .fillCircle(hx + (giant ? 5 : 3), hy - 2.5, giant ? 1.2 : 0.9)
        .fillCircle(hx - (giant ? 5 : 3), hy - 2.5, giant ? 1.2 : 0.9);
    });
  }

  /** A short line the HUD shows for a moment. */
  toast(text: string): void {
    this.events.emit('toast', text);
  }

  private handle(events: GameEvent[]): void {
    const s = this.state;
    for (const e of events) {
      switch (e.type) {
        case 'rainStart':
          this.toast('Rain!');
          announce('Rain begins. The ground gives up its moisture more slowly now.');
          break;
        case 'rainEnd':
          announce('The rain has stopped.');
          break;
        case 'crossing':
          announce('A new stream, one Moss has never swum before.');
          this.toast('New stream!');
          ring(this, s.moss.x, s.moss.y, PALETTE.stream, 70);
          burst(this, s.moss.x, s.moss.y, [0x9fe0ee, 0xffffff], 34, { scale: 0.5 });
          break;
        case 'dry':
          announce('Too dry to go on.');
          break;
        case 'won':
          announce('Moss has found a way across.');
          ring(this, s.moss.x, s.moss.y, PALETTE.gold, 110);
          burst(this, s.moss.x, s.moss.y, [PALETTE.gold, 0xfff0b8, 0x9fe0ee], 60, {
            speed: 260,
            life: 1100,
          });
          break;
        case 'predatorWarn':
          if (e.near)
            announce(
              e.kind === 'giant'
                ? 'Something big is stirring in the pool. Back off, or raise your tail.'
                : 'A garter snake is rearing up nearby. Back off, or raise your tail.',
            );
          break;
        case 'deterred':
          ring(this, s.moss.x, s.moss.y, PALETTE.gold, 60);
          burst(this, s.moss.x, s.moss.y, [PALETTE.gold, 0xffffff], 24, { scale: 0.45 });
          announce(e.kind === 'giant' ? 'The giant salamander backs off.' : 'The snake backs off.');
          break;
        case 'caught':
          shake(this, 180, 0.006);
          break;
        case 'lost':
          announce(
            e.reason === 'dry'
              ? 'Out of moisture.'
              : e.reason === 'caught'
                ? `Caught by a ${this.state.caughtBy === 'giant' ? 'Pacific giant salamander' : 'garter snake'}.`
                : 'Out of time.',
          );
          break;
      }
    }
  }
}
