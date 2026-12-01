import Phaser from 'phaser';
import { sound } from '../audio/Sound';
import { CHARACTER_ORDER, CHARACTERS } from '../content/characters';
import { PALETTE, ZOOM } from '../config/gameConfig';
import { progress } from '../config/progress';
import { getLevel } from '../levels';
import type { LevelConfig } from '../levels/types';
import {
  buzzPulse,
  createColony,
  stepColony,
  TUNING,
  type ColonyEvent,
  type ColonyState,
  type Worker,
} from '../systems/colony';
import { createQueenlessState, stepQueenless, type QueenlessState } from '../systems/queenlessMode';
import { beeKey, FLOWERS } from '../render/art';
import { paintMeadow, WORLD } from '../render/meadow';
import { announce } from '../ui/announce';
import { shouldPlayTutorial, startCoach } from '../ui/Coach';
import { burst, light, motes, pop, ring, shake } from '../ui/fx';

/** Drag input (the HUD draws the stick) and the HUD's pulse button. */
export const touchInput = {
  dx: 0,
  dy: 0,
  pulse: false,
  stick: null as { id: number; x: number; y: number } | null,
};

const STEP = 1 / 30;
const SITE_TEXTURE: Record<string, string> = {
  flower: 'flower-rose',
  broodCell: 'brood-cell',
  debris: 'debris',
  storage: 'storage',
};

export class LevelScene extends Phaser.Scene {
  colony!: ColonyState;
  level: LevelConfig | null = null;
  queenlessMode = false;
  private queenless: QueenlessState | null = null;
  private acc = 0;
  private workerSprites = new Map<number, Phaser.GameObjects.Image>();
  private siteSprites = new Map<string, Phaser.GameObjects.Image>();
  private fx!: Phaser.GameObjects.Graphics;
  pulseCooldown = 0;
  get pulseEnabled(): boolean {
    return this.queenlessMode || (this.level?.buzzPulseEnabled ?? true);
  }
  private pulsePressed = false;
  private keys: Record<string, Phaser.Input.Keyboard.Key> = {};
  private ended = false;
  /** The tutorial is running: the clock waits and nothing is scored. */
  teaching = false;
  private pulses = 0;
  private deliveries = 0;
  private glows = new Map<string, Phaser.GameObjects.Image>();
  private clouds: Phaser.GameObjects.Image[] = [];
  /** Read by HudScene: a visible echo of the game's bigger announce()-only moments, which used
   *  to have no on-screen confirmation at all for a sighted player. */
  toastText = '';
  toastUntil = 0;
  /** The level's name and one line, shown by the HUD for a moment at the start. */
  banner = { title: '', line: '' };

  constructor() {
    super('Level');
  }

  create(data: { levelId?: string; queenlessMode?: boolean }): void {
    this.queenlessMode = data.queenlessMode ?? false;
    this.acc = 0;
    this.ended = false;
    this.pulseCooldown = 0;
    this.pulsePressed = false;
    this.teaching = false;
    this.glows = new Map();
    this.workerSprites = new Map();
    this.siteSprites = new Map();
    this.toastText = '';
    this.toastUntil = 0;
    touchInput.dx = 0;
    touchInput.dy = 0;
    touchInput.pulse = false;
    touchInput.stick = null;

    if (this.queenlessMode) {
      this.level = null;
      this.queenless = createQueenlessState(Math.floor(Math.random() * 1e9));
      this.colony = this.queenless.colony;
    } else {
      this.level = getLevel(data.levelId ?? 'level-1');
      this.queenless = null;
      this.colony = createColony(this.level.colony, Math.floor(Math.random() * 1e9));
    }

    const cam = this.cameras.main;
    cam.setBackgroundColor(0x15291c).setZoom(ZOOM).setBounds(WORLD.x, WORLD.y, WORLD.w, WORLD.h);
    this.drawGround();

    let blooms = 0;
    for (const site of this.colony.sites) {
      if (site.kind === 'rest') continue;
      const key =
        site.kind === 'flower'
          ? FLOWERS[blooms++ % FLOWERS.length]!
          : (SITE_TEXTURE[site.kind] ?? 'debris');
      const glow = light(
        this,
        site.pos.x,
        site.pos.y,
        site.kind === 'broodCell' ? PALETTE.rose : PALETTE.honey,
        site.kind === 'storage' ? 62 : 40,
        0.4,
      ).setDepth(1);
      this.glows.set(site.id, glow);
      const img = this.add.image(site.pos.x, site.pos.y, key).setDepth(2);
      if (site.kind === 'storage') img.setScale(1.4);
      this.siteSprites.set(site.id, img);
    }
    for (const w of this.colony.workers) {
      const img = this.add
        .image(w.pos.x, w.pos.y, beeKey(this.characterFor(w)?.id, 0))
        .setDepth(w.isPlayer ? 10 : 5)
        .setScale(this.beeScale(w));
      this.workerSprites.set(w.id, img);
    }
    const player = this.colony.workers.find((w) => w.isPlayer);
    if (player) {
      const sprite = this.workerSprites.get(player.id);
      if (sprite) cam.startFollow(sprite, true, 0.12, 0.12);
    }

    this.fx = this.add.graphics().setDepth(20);
    this.buildInput();
    const intro = this.queenlessMode
      ? ['No queen from the start, and it only gets harder.']
      : this.level!.intro;
    this.banner = this.queenlessMode
      ? { title: 'QUEENLESS MODE', line: 'Hold on.' }
      : { title: this.level!.name.toUpperCase(), line: this.level!.tagline };
    this.scene.launch('Hud', { level: this });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scene.stop('Hud');
      this.input.keyboard?.removeAllListeners();
    });
    sound.playSong(this.queenlessMode ? 'colony' : 'title');

    announce(`${this.banner.title}. ${intro.join(' ')}`);
    this.maybeTutorial();
  }

  /** Level 1: move, gather, deliver. Level 2: the Buzz Pulse. The clock waits for both. */
  private maybeTutorial(): void {
    const id = this.level?.id;
    const player = this.colony.workers.find((w) => w.isPlayer);
    if (!player) return;
    const lesson = id === 'level-1' ? 'basics' : id === 'level-2' ? 'pulse' : null;
    if (!lesson || !shouldPlayTutorial(lesson)) return;
    this.teaching = true;
    this.pulses = 0;
    this.deliveries = 0;
    const from = { ...player.pos };
    const nearest = (kind: string) => {
      const sites = this.colony.sites.filter((s) => s.kind === kind);
      sites.sort(
        (a, b) =>
          Math.hypot(a.pos.x - player.pos.x, a.pos.y - player.pos.y) -
          Math.hypot(b.pos.x - player.pos.x, b.pos.y - player.pos.y),
      );
      const site = sites[0];
      return site ? { x: site.pos.x, y: site.pos.y, r: 22 } : null;
    };
    const nearestBee = () =>
      this.colony.workers
        .filter((w) => !w.isPlayer && !w.removed)
        .sort(
          (a, b) =>
            Math.hypot(a.pos.x - player.pos.x, a.pos.y - player.pos.y) -
            Math.hypot(b.pos.x - player.pos.x, b.pos.y - player.pos.y),
        )[0];
    const steps =
      lesson === 'basics'
        ? [
            {
              text: { touch: 'Drag to fly', keys: 'Fly: arrows or WASD', pad: 'Fly: stick' },
              done: () => Math.hypot(player.pos.x - from.x, player.pos.y - from.y) > 40,
            },
            {
              text: 'Touch a flower',
              target: () => nearest('flower'),
              done: () => player.carrying,
            },
            {
              text: 'Carry it to the honeypot',
              target: () => nearest('storage'),
              done: () => this.deliveries > 0,
            },
          ]
        : [
            {
              text: 'Fly to another bee',
              target: () => {
                const w = nearestBee();
                return w ? { x: w.pos.x, y: w.pos.y, r: 18 } : null;
              },
              done: () => {
                const w = nearestBee();
                return (
                  !w ||
                  Math.hypot(w.pos.x - player.pos.x, w.pos.y - player.pos.y) <
                    TUNING.pulseRadius * 0.6
                );
              },
            },
            {
              text: {
                touch: 'Tap PULSE to alert the bees',
                keys: 'SPACE: alert the bees',
                pad: 'A: alert the bees',
              },
              done: () => this.pulses > 0,
            },
          ];
    startCoach(this, {
      id: lesson,
      steps,
      skipAt: { x: this.scale.width - 20, y: 196 },
      onEnd: () => {
        this.teaching = false;
        this.resetScore();
        this.colony.foodReserves = Math.max(50, this.colony.foodReserves);
        this.events.emit('banner');
      },
    });
  }

  private resetScore(): void {
    this.colony.time = 0;
    this.colony.healthSampleSum = 0;
    this.colony.healthSampleCount = 0;
  }

  private characterFor(w: Worker) {
    const id = CHARACTER_ORDER.find((c) => CHARACTERS[c].name === w.name);
    return id ? CHARACTERS[id] : undefined;
  }

  private drawGround(): void {
    paintMeadow(
      this,
      this.colony.sites
        .filter((s) => s.kind !== 'rest')
        .map((s) => ({ x: s.pos.x, y: s.pos.y, kind: s.kind })),
      this.level?.number ?? 77,
    );
    // Sunlight through leaves, drifting slowly, and pollen in the air.
    this.clouds = [0, 1, 2, 3, 4, 5].map((i) =>
      light(
        this,
        i * 220 - 60,
        80 + ((i * 317) % 620),
        0xfff0b0,
        150 + ((i * 37) % 70),
        0.2,
      ).setDepth(15),
    );
    motes(this, {
      color: [PALETTE.honeyLight, PALETTE.cream],
      count: 70,
      scale: [0.08, 0.28],
      area: WORLD,
      depth: 14,
    });
  }

  private buildInput(): void {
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
      kb.on('keydown-SPACE', () => (this.pulsePressed = true));
      kb.on('keydown-E', () => (this.pulsePressed = true));
      kb.on('keydown-ESC', () => this.pause());
      kb.on('keydown-P', () => this.pause());
      kb.on('keydown-R', () =>
        this.scene.restart({ levelId: this.level?.id, queenlessMode: this.queenlessMode }),
      );
    }
    this.input.addPointer(2);
    // One finger (or the mouse) steers; the others stay free for the pulse button.
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!touchInput.stick && p.x < this.scale.width * 0.7)
        touchInput.stick = { id: p.id, x: p.x, y: p.y };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const s = touchInput.stick;
      if (!s || s.id !== p.id || !p.isDown) return;
      const dx = p.x - s.x;
      const dy = p.y - s.y;
      const d = Math.hypot(dx, dy);
      touchInput.dx = d > 8 ? dx / Math.max(50, d) : 0;
      touchInput.dy = d > 8 ? dy / Math.max(50, d) : 0;
    });
    const endDrag = (p: Phaser.Input.Pointer) => {
      if (touchInput.stick?.id !== p.id) return;
      touchInput.stick = null;
      touchInput.dx = 0;
      touchInput.dy = 0;
    };
    this.input.on('pointerup', endDrag);
    this.input.on('pointerupoutside', endDrag);
  }

  pause(): void {
    if (this.colony.done || (this.queenless?.collapsed ?? false)) return;
    sound.play('click');
    this.scene.pause();
    this.scene.launch('Pause', { levelId: this.level?.id, queenlessMode: this.queenlessMode });
  }

  /** HudScene reads toastText/toastUntil and shows them in a corner box — a visible counterpart
   *  to announce(), which only ever reached a screen reader. */
  toast(message: string, ms = 2400): void {
    this.toastText = message;
    this.toastUntil = this.time.now + ms;
  }

  private readInput(): { dx: number; dy: number } {
    const k = (n: string) => this.keys[n]?.isDown === true;
    let dx = (k('right') || k('d') ? 1 : 0) - (k('left') || k('a') ? 1 : 0) + touchInput.dx;
    let dy = (k('down') || k('s') ? 1 : 0) - (k('up') || k('w') ? 1 : 0) + touchInput.dy;
    const pad = this.input.gamepad?.pad1;
    if (pad) {
      if (Math.abs(pad.leftStick.x) > 0.2) dx = pad.leftStick.x;
      if (Math.abs(pad.leftStick.y) > 0.2) dy = pad.leftStick.y;
      if (pad.A || pad.B) this.pulsePressed ||= true;
    }
    return { dx: Phaser.Math.Clamp(dx, -1, 1), dy: Phaser.Math.Clamp(dy, -1, 1) };
  }

  override update(time: number, delta: number): void {
    const done = this.colony.done || (this.queenless?.collapsed ?? false);
    if (!done) {
      this.acc += Math.min(delta, 100) / 1000;
      const input = this.readInput();
      this.pulseCooldown = Math.max(0, this.pulseCooldown - delta / 1000);
      const wantPulse = this.pulsePressed || touchInput.pulse;
      this.pulsePressed = false;
      touchInput.pulse = false;
      while (this.acc >= STEP) {
        this.acc -= STEP;
        const events = this.queenless
          ? stepQueenless(this.queenless, input, STEP)
          : stepColony(this.colony, input, STEP);
        this.handle(events);
        if (this.teaching) this.resetScore();
      }
      if (wantPulse && this.pulseEnabled && this.pulseCooldown <= 0) {
        const player = this.colony.workers.find((w) => w.isPlayer);
        if (player) {
          const affected = buzzPulse(this.colony, player.pos);
          this.pulseCooldown = TUNING.pulseCooldown;
          sound.play('pulse');
          this.events.emit('pulse', player.pos);
          // "Noticed", not "told what to do": the pulse never assigns a task, it only raises
          // attention. The bees that noticed show a "!" for as long as it lasts.
          if (affected > 0) this.pulses++;
          ring(this, player.pos.x, player.pos.y, PALETTE.honey, TUNING.pulseRadius, 19);
          burst(this, player.pos.x, player.pos.y, [PALETTE.honey, PALETTE.honeyLight], 18, {
            scale: 0.35,
            speed: 130,
          });
          announce(
            affected > 0
              ? `Buzz Pulse. ${affected} nearby worker${affected === 1 ? '' : 's'} noticed what's needed nearby.`
              : 'Buzz Pulse. Nobody nearby to notice.',
          );
          if (affected === 0) this.toast('Nobody nearby', 1200);
        }
      }
    } else if (!this.ended) {
      this.ended = true;
      sound.stopSong();
      sound.play(this.queenlessMode ? 'lose' : 'win');
      this.time.delayedCall(1200, () =>
        this.scene.start('Results', {
          levelId: this.level?.id,
          queenlessMode: this.queenlessMode,
          colony: this.colony,
        }),
      );
    }
    this.draw(time);
  }

  private beeScale(w: Worker): number {
    return w.isPlayer ? 0.95 : 0.78;
  }

  private draw(time: number): void {
    const reduced = progress().reducedEffects;
    const g = this.fx;
    g.clear();
    for (const w of this.colony.workers) {
      const sprite = this.workerSprites.get(w.id);
      if (!sprite) continue;
      const dx = w.pos.x - sprite.x;
      const dy = w.pos.y - sprite.y;
      // Bees face the way they fly (the art faces up).
      if (Math.hypot(dx, dy) > 0.25)
        sprite.rotation = Phaser.Math.Angle.RotateTo(
          sprite.rotation,
          Math.atan2(dy, dx) + Math.PI / 2,
          0.2,
        );
      sprite.setVisible(!w.removed).setPosition(w.pos.x, w.pos.y);
      if (w.removed) continue;
      const flap = w.state === 'resting' || reduced ? 0 : Math.floor(time / 60) % 2;
      sprite.setTexture(beeKey(this.characterFor(w)?.id, flap));
      sprite.setAlpha(
        w.reproductiveActivation > 0.5 && !reduced ? 0.75 + Math.sin(time / 150) * 0.2 : 1,
      );
      if (w.reproductiveActivation > 0.5)
        g.lineStyle(1.5, PALETTE.rose, 0.8).strokeCircle(w.pos.x, w.pos.y, 17);
      if (!w.isPlayer && w.pulseBoostUntil > this.colony.time)
        this.drawAlert(w.pos.x, w.pos.y - 22);
      if (w.carrying && !w.isPlayer)
        g.fillStyle(PALETTE.honey, 0.9).fillCircle(w.pos.x, w.pos.y - 14, 2.6);
    }
    for (const site of this.colony.sites) {
      const sprite = this.siteSprites.get(site.id);
      const glow = this.glows.get(site.id);
      if (!sprite || !glow) continue;
      const beat = reduced ? 0 : Math.sin(time / 420 + site.pos.x) * 0.05;
      if (site.kind === 'storage') {
        glow.setAlpha(0.3 + Math.min(1, this.colony.foodReserves / 100) * 0.4 + beat);
        continue;
      }
      const scale = site.kind === 'debris' ? 0.6 + site.level * 0.6 : 0.55 + site.level * 0.6;
      sprite.setScale(scale);
      if (site.kind === 'flower') {
        sprite.setAlpha(0.6 + site.level * 0.4);
        if (!reduced) sprite.rotation = Math.sin(time / 900 + site.pos.y) * 0.08;
      }
      glow.setAlpha(site.kind === 'debris' ? 0 : Math.max(0, site.level * 0.5 + beat));
      // Brood and litter that badly need someone ask for it, by shape as well as colour.
      if (site.kind !== 'flower' && site.level > 0.75) this.drawAlert(site.pos.x, site.pos.y - 30);
    }
    this.clouds.forEach((c, i) => {
      if (!reduced) c.x = ((i * 220 + time / 90) % (WORLD.w + 300)) + WORLD.x - 150;
    });
    const player = this.colony.workers.find((w) => w.isPlayer);
    if (!player) return;
    g.lineStyle(2, PALETTE.cream, 0.55).strokeCircle(player.pos.x, player.pos.y, 20);
    if (player.carrying) {
      const y = player.pos.y - 24 + (reduced ? 0 : Math.sin(time / 200) * 2);
      g.fillStyle(PALETTE.amber, 1).fillCircle(player.pos.x, y, 6);
      g.fillStyle(PALETTE.honeyLight, 1).fillCircle(player.pos.x - 1.4, y - 1.6, 3.4);
      g.lineStyle(1.5, PALETTE.ink, 0.8).strokeCircle(player.pos.x, y, 6);
    }
  }

  /** A little "!" bubble. */
  private drawAlert(x: number, y: number): void {
    const g = this.fx;
    g.fillStyle(PALETTE.cream, 0.95).fillCircle(x, y, 6.5);
    g.lineStyle(1.2, PALETTE.ink, 0.9).strokeCircle(x, y, 6.5);
    g.fillStyle(0xa8431f, 1)
      .fillRect(x - 1.1, y - 4.2, 2.2, 5)
      .fillCircle(x, y + 3, 1.3);
  }

  private isPlayer(id: number): boolean {
    return this.colony.workers.find((w) => w.id === id)?.isPlayer ?? false;
  }

  private splash(workerId: number, color: number, count: number): void {
    const w = this.colony.workers.find((x) => x.id === workerId);
    if (w)
      burst(this, w.pos.x, w.pos.y, [color, PALETTE.cream], count, { scale: 0.35, speed: 110 });
  }

  private handle(events: ColonyEvent[]): void {
    const reduced = progress().reducedEffects;
    for (const e of events) {
      switch (e.type) {
        case 'forageStart':
          if (this.isPlayer(e.workerId)) this.splash(e.workerId, PALETTE.honeyLight, 10);
          break;
        case 'delivered':
          if (this.isPlayer(e.workerId)) {
            this.deliveries++;
            this.splash(e.workerId, PALETTE.honey, 26);
            const home = this.colony.sites.find((x) => x.kind === 'storage');
            const pot = home && this.siteSprites.get(home.id);
            if (pot) pop(this, pot, 0.2);
          }
          sound.play('deliver');
          break;
        case 'broodCared':
          sound.play('broodCare');
          this.splash(e.workerId, PALETTE.rose, 14);
          break;
        case 'debrisCleared':
          sound.play('click');
          this.splash(e.workerId, PALETTE.moss, 14);
          break;
        case 'reorganized': {
          const w = this.colony.workers.find((x) => x.id === e.workerId);
          if (w) {
            sound.play('reorganize');
            announce(
              `${w.name} shifts to ${e.into === 'nestMaintenance' ? 'nest maintenance' : e.into}.`,
            );
          }
          break;
        }
        case 'reproductiveCompetition':
          sound.play('disturbance');
          break;
        case 'disturbance': {
          sound.play('disturbance');
          shake(this, 200, 0.004);
          const msg =
            e.kind === 'removeForagers'
              ? 'Foragers are gone!'
              : e.kind === 'resourceShortage'
                ? 'The flowers are fading!'
                : 'Something has changed.';
          announce(msg);
          this.toast(msg);
          break;
        }
        case 'queenLost':
          sound.play('queenLost');
          if (!reduced) this.cameras.main.flash(400, 40, 20, 10);
          announce('The queen is gone.');
          this.toast('The queen is gone.', 3200);
          break;
        case 'done':
          break;
        default:
          break;
      }
    }
  }
}
