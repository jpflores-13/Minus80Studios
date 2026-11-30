import Phaser from 'phaser';
import { CHARACTER_PITCH, sound, type SfxName } from '../audio/Sound';
import { getCharacter, preyNoun, preySpritePrefix, threatNoun } from '../characters';
import type { CharacterConfig } from '../characters/types';
import { PIXEL } from '../config/gameConfig';
import { markOnce, settings } from '../config/settings';
import { TUNING } from '../config/tuning';
import { Reef } from '../entities/Reef';
import { HuntControls } from '../input/HuntControls';
import { TouchControls } from '../input/TouchControls';
import { applyAssist } from '../systems/assist';
import { createHunt, isCatchable, stepHunt, type HuntEvent, type HuntState } from '../systems/hunt';
import { Button } from '../ui/Button';
import { announce } from '../ui/announce';
import { Hud } from '../ui/Hud';
import { shouldPlayTutorial, startCoach } from '../ui/Coach';
import { burst, fxBudget, glowTexture, light, ring, shake } from '../ui/fx';
import { TEXT_STYLES } from '../ui/text';

export interface HuntSceneData {
  characterId?: string;
  seed?: number;
}

// The player's chosen keys, shown in the help text.
const slotKeys = () => {
  const k = settings().keys;
  return {
    primary: keyLabel(k.primary),
    secondary: keyLabel(k.secondary),
    capture: keyLabel(k.capture),
  };
};
const keyLabel = (name: string) => ({ SPACE: 'Space', ESC: 'Esc' })[name] ?? name;
const CLOUD_COLORS = { override: 0xe9dcc0 } as const;

// Reads input, steps the hunt, draws the result. Rules live in systems/hunt.ts.
export class HuntScene extends Phaser.Scene {
  private state!: HuntState;
  private character!: CharacterConfig;
  private controls!: HuntControls;
  private touch: TouchControls | null = null;
  private reef!: Reef;
  private hud!: Hud;
  private snail!: Phaser.GameObjects.Image;
  // One sprite/icon per threat. A lone octopus or shark is a pod of one; the orca pod (Glaucus's
  // threat) is several, drawn much bigger — see BootScene's drawOrcaThreat and docs/SCIENCE.md.
  private threatSprites: Phaser.GameObjects.Image[] = [];
  private threatIcons: Phaser.GameObjects.Text[] = [];
  private fishSprites = new Map<number, Phaser.GameObjects.Image>();
  private fishIcons = new Map<number, Phaser.GameObjects.Text>();
  private fx!: Phaser.GameObjects.Graphics;
  private flashes: {
    from: { x: number; y: number };
    to: { x: number; y: number };
    until: number;
    hit: boolean;
  }[] = [];
  private helpCard!: Phaser.GameObjects.Text;
  private tutorial: { primary: boolean; secondary: boolean; capture: boolean } | null = null;
  private shadows: Phaser.GameObjects.Image[] = [];
  private aura!: Phaser.GameObjects.Image;
  private ended = false;
  private pitch = 1;

  constructor() {
    super('Hunt');
  }

  create(data: HuntSceneData): void {
    this.character = getCharacter(data.characterId ?? 'atlas');
    this.pitch = CHARACTER_PITCH[this.character.id] ?? 1;
    const seed = data.seed ?? Math.floor(Math.random() * 1e9);
    this.state = createHunt(
      this.character,
      seed,
      { width: this.scale.width, height: this.scale.height },
      { relaxed: settings().relaxed },
    );
    this.ended = false;
    this.flashes = [];
    this.fishSprites.clear();
    this.fishIcons.clear();
    this.tutorial = null;

    this.reef = new Reef(this, 2026);
    this.fx = this.add.graphics().setDepth(5);
    const spritePrefix = preySpritePrefix(this.character);
    for (const f of this.state.fish) {
      this.fishSprites.set(
        f.id,
        this.add
          .image(f.pos.x, f.pos.y, `${spritePrefix}-${f.school % 3}`)
          .setScale(PIXEL)
          .setDepth(10),
      );
      this.fishIcons.set(
        f.id,
        this.add.text(f.pos.x, f.pos.y, '', TEXT_STYLES.small).setOrigin(0.5).setDepth(12),
      );
    }
    this.shadows = [null, ...this.state.fish].map((f) =>
      this.add
        .image(0, 0, glowTexture(this))
        .setTint(0x1a1206)
        .setDisplaySize(f ? 44 : 84, f ? 22 : 44)
        .setAlpha(0.55)
        .setDepth(4),
    );
    this.aura = light(this, 0, 0, this.character.palette.accent, 110, 0.4).setDepth(4);
    this.snail = this.add
      .image(this.state.snail.pos.x, this.state.snail.pos.y, `player-${this.character.id}`)
      .setScale(PIXEL)
      .setDepth(11);

    new Button(
      this,
      this.scale.width - 60,
      42,
      90,
      60,
      '⌂',
      () => this.scene.start('Title'),
      this.character.palette.accent,
    );
    new Button(
      this,
      this.scale.width - 162,
      42,
      90,
      60,
      'II',
      () => this.pauseHunt(),
      this.character.palette.accent,
    );
    const pod = [this.state.predator, ...this.state.pack];
    this.threatSprites = pod.map((m) =>
      this.add
        .image(m.pos.x, m.pos.y, this.character.threat)
        .setScale(PIXEL)
        .setDepth(11)
        .setVisible(!settings().relaxed),
    );
    this.threatIcons = pod.map((m) =>
      this.add
        .text(m.pos.x, m.pos.y, '', { ...TEXT_STYLES.hud, color: '#ffb3c1' })
        .setOrigin(0.5)
        .setDepth(12),
    );
    this.controls = new HuntControls(this);
    this.touch = this.sys.game.device.input.touch
      ? new TouchControls(this, this.character, () => this.state)
      : null;
    // Some browsers don't report touch support up front; switch on at the first touch.
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.wasTouch && !this.touch) {
        this.touch = new TouchControls(this, this.character, () => this.state);
        this.helpCard.setText(this.helpText());
      }
    });
    this.hud = new Hud(this, this.character);
    this.helpCard = this.add
      .text(this.scale.width / 2, 170, this.helpText(), { ...TEXT_STYLES.small, lineSpacing: 6 })
      .setOrigin(0.5, 0)
      .setDepth(110)
      .setBackgroundColor('#06192be6')
      .setPadding(16, 12, 16, 12);
    this.helpCard.setVisible(false);
    announce(
      `Hunt started as ${this.character.name}. Capture ${TUNING.hunt.objectiveCaptures} ` +
        `${preyNoun(this.character, TUNING.hunt.objectiveCaptures)}. ${this.helpText()}`,
    );

    const kb = this.input.keyboard;
    const mapped = Object.values(settings().keys);
    const bind = (key: string, fn: () => void) => {
      if (!mapped.includes(key)) kb?.on(`keydown-${key}`, fn);
    };
    kb?.on(`keydown-${settings().keys.pause}`, () => this.pauseHunt());
    bind('P', () => this.pauseHunt());
    bind('R', () => this.scene.restart({ characterId: this.character.id }));
    bind('H', () => {
      this.helpCard.setVisible(!this.helpCard.visible);
      if (this.helpCard.visible) announce(this.helpText());
    });
    bind('M', () => this.hud.say(sound.toggleMute() ? 'Sound off' : 'Sound on'));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb?.removeAllListeners();
      sound.stopAmbience();
    });
    this.input.once('pointerdown', () => sound.unlock());
    sound.unlock();
    sound.startAmbience();
    this.cameras.main.fadeIn(500);

    this.maybeTutorial();
    if (import.meta.env.DEV) {
      void import('../debug/DebugPanel').then(({ DebugPanel }) =>
        DebugPanel.attach(this, () => this.state),
      );
    }
  }

  /** First hunt with each animal: no timer, no danger, full venom until it is learned. */
  private maybeTutorial(): void {
    const id = `hunt-${this.character.id}`;
    if (!shouldPlayTutorial(id)) return;
    const s = this.state;
    const done = { primary: false, secondary: false, capture: false };
    this.tutorial = done;
    const wasRelaxed = s.options.relaxed;
    s.options.relaxed = true;
    const start = { ...s.snail.pos };
    const { width, height } = this.scale;
    const spots = {
      primary: { x: width - 130, y: height - 335 },
      secondary: { x: width - 230, y: height - 125 },
      capture: { x: width - 85, y: height - 185 },
    };
    const aim = (slot: 'primary' | 'secondary' | 'capture') => () => {
      if (this.touch) return { ...spots[slot], r: 72, screen: true };
      const live = s.fish.filter((f) => f.mode !== 'captured');
      const f = live.sort(
        (a, b) =>
          Math.hypot(a.pos.x - s.snail.pos.x, a.pos.y - s.snail.pos.y) -
          Math.hypot(b.pos.x - s.snail.pos.x, b.pos.y - s.snail.pos.y),
      )[0];
      return f ? { x: f.pos.x, y: f.pos.y, r: 34 } : null;
    };
    const step = (slot: 'primary' | 'secondary' | 'capture', verb: string) => ({
      text: {
        keys: `${verb} Press ${slotKeys()[slot]}`,
        touch: `${verb} Tap ${this.character.abilities[slot].label}`,
      },
      target: aim(slot),
      done: () => done[slot],
    });
    startCoach(this, {
      id,
      edge: 'top',
      offset: 150,
      skipAt: { x: width - 226, y: 14 },
      steps: [
        {
          text: { keys: 'WASD or arrows to move', touch: 'Drag MOVE' },
          target: () =>
            this.touch
              ? { x: 130, y: height - 150, r: 90, screen: true }
              : { x: s.snail.pos.x, y: s.snail.pos.y, r: 40 },
          done: () => Math.hypot(s.snail.pos.x - start.x, s.snail.pos.y - start.y) > 40,
        },
        step('primary', 'Get close.'),
        step('secondary', 'Now'),
        step('capture', 'Weak? Grab it!'),
      ],
      onEnd: () => {
        this.tutorial = null;
        markOnce('tutorialDone', this.character.id);
        s.options.relaxed = wasRelaxed;
        s.time = 0;
        this.threatSprites.forEach((t) => t.setVisible(!wasRelaxed));
        if (!wasRelaxed) this.hud.say(`Now watch for the ${threatNoun(this.character)}!`, 2500);
      },
    });
  }

  override update(time: number, deltaMs: number): void {
    // Clamp dt so a backgrounded tab doesn't simulate a giant time step.
    const dt = Math.min(deltaMs / 1000, 0.1);
    this.touch?.update();
    const keyboard = this.controls.read();
    const raw = this.touch ? this.touch.apply(keyboard) : keyboard;
    const input = settings().assist ? applyAssist(this.state, raw) : raw;
    if (this.tutorial) {
      this.state.venom.reserve = this.state.venom.max;
      this.threatSprites.forEach((t) => t.setVisible(false));
    }
    const before = this.state.captured;
    const events = stepHunt(this.state, input, dt);
    if (this.state.captured > before) {
      announce(
        `${this.state.captured} of ${TUNING.hunt.objectiveCaptures} ` +
          `${preyNoun(this.character, TUNING.hunt.objectiveCaptures)} captured.`,
      );
    }
    for (const e of events) this.react(e);
    this.reef.update(time, dt);
    this.draw(time);
    this.hud.update(this.state, this.touch !== null);
  }

  private helpText(): string {
    const c = this.character;
    const lines = (['primary', 'secondary', 'capture'] as const).map(
      (slot) => `${slotKeys()[slot]}   ${c.abilities[slot].label}`,
    );
    return [c.combo, ...lines, `Hold still to hide from the ${threatNoun(c)}`].join('\n');
  }

  private sfx(name: SfxName): void {
    sound.play(name, this.pitch);
  }

  private tick(step: 'primary' | 'secondary' | 'capture'): void {
    if (!this.tutorial || this.tutorial[step]) return;
    this.tutorial[step] = true;
  }

  /** Which slot (primary/secondary/capture) holds an ability of this kind, for this character.
   *  Slot assignment varies per character (e.g. Pounce is Cipher's secondary, not primary), so
   *  event reactions below look this up instead of assuming a fixed slot. */
  private slotOfKind(
    kind: CharacterConfig['abilities']['primary']['kind'],
  ): 'primary' | 'secondary' | 'capture' | null {
    const c = this.character;
    if (c.abilities.primary.kind === kind) return 'primary';
    if (c.abilities.secondary.kind === kind) return 'secondary';
    if (c.abilities.capture.kind === kind) return 'capture';
    return null;
  }

  /** The ability (primary or secondary) that actually creates a tether for this character —
   *  'strike' for the cone snails and Cipher, 'pursuit' for Glaucus — used to name it in denied
   *  and capture-miss messages instead of assuming it's always the primary slot. */
  private tetherAbilityLabel(): string {
    const c = this.character;
    const slot = this.slotOfKind('strike') ?? this.slotOfKind('pursuit');
    return slot ? c.abilities[slot].label : c.abilities.primary.label;
  }

  private react(e: HuntEvent): void {
    const now = this.time.now;
    switch (e.type) {
      case 'cloud':
        this.helpCard.setVisible(false);
        this.sfx('cloud');
        this.tick(e.effect === this.cloudEffect('primary') ? 'primary' : 'secondary');
        break;
      case 'strike-hit':
        this.helpCard.setVisible(false);
        this.flashes.push({ from: e.from, to: e.to, until: now + 180, hit: true });
        this.sfx('strike');
        burst(this, e.to.x, e.to.y, [0xffe9a8, 0xffffff], 18, { speed: 220 });
        shake(this, 90, 0.004);
        this.tick(this.slotOfKind('strike') ?? 'primary');
        break;
      case 'strike-miss':
        this.flashes.push({ from: e.from, to: e.to, until: now + 180, hit: false });
        this.sfx('miss');
        this.hud.say('Missed!');
        break;
      case 'lock':
        this.sfx('lock');
        this.tick(this.slotOfKind('lock') ?? 'secondary');
        break;
      case 'reel-start':
        this.sfx('reel');
        break;
      case 'tether-broken':
        this.sfx('snap');
        this.hud.say(`Broke free! Try ${this.character.abilities.secondary.label}`);
        break;
      case 'camouflage-on':
        this.helpCard.setVisible(false);
        this.sfx('cloud');
        this.tick(this.slotOfKind('camouflage') ?? 'primary');
        this.hud.say('Hidden!');
        break;
      case 'camouflage-off':
        break;
      case 'pursuit-start':
        this.helpCard.setVisible(false);
        this.sfx('lock');
        this.tick(this.slotOfKind('pursuit') ?? 'primary');
        break;
      case 'pursuit-miss':
        this.sfx('miss');
        this.hud.say('Too far');
        break;
      case 'pursuit-catch':
        this.sfx('lock');
        break;
      case 'pursuit-lost':
        this.sfx('snap');
        this.hud.say('It got away! Try Burst');
        break;
      case 'burst':
        this.sfx('reel');
        this.tick(this.slotOfKind('burst') ?? 'secondary');
        break;
      case 'capture':
        if (!settings().reducedEffects) this.cameras.main.shake(120, 0.002);
        ring(this, this.snail.x, this.snail.y, this.character.palette.accent, 90);
        burst(this, this.snail.x, this.snail.y, [this.character.palette.accent, 0xffffff], 34, {
          speed: 260,
        });
        for (const id of e.fishIds) {
          const sprite = this.fishSprites.get(id);
          if (sprite)
            this.tweens.add({
              targets: sprite,
              x: this.snail.x,
              y: this.snail.y,
              scale: 0,
              duration: 350,
            });
          this.fishIcons.get(id)?.setText('');
        }
        this.sfx('capture');
        this.tick('capture');
        this.hud.say(
          e.fishIds.length > 1
            ? `Captured ${e.fishIds.length} ${preyNoun(this.character, e.fishIds.length)}!`
            : 'Captured!',
        );
        break;
      case 'capture-miss':
        this.sfx('denied');
        this.hud.say('Weaken it first');
        break;
      case 'denied':
        this.sfx('denied');
        this.hud.say(
          e.reason === 'cooldown'
            ? 'Not yet'
            : e.reason === 'no-venom'
              ? `Low ${this.character.resourceName.toLowerCase()}`
              : `${this.tetherAbilityLabel()} first`,
        );
        break;
      case 'predator-chase':
        if (this.state.options.relaxed) break;
        this.sfx('warn');
        this.hud.say('Spotted! Freeze or flee!', 2500);
        break;
      case 'grabbed':
        this.sfx('grab');
        shake(this, 280, 0.01);
        this.cameras.main.flash(fxBudget() > 0 ? 160 : 0, 120, 10, 20);
        this.hud.say('Grabbed!', 2500);
        break;
      case 'won':
      case 'lost':
        this.finish(e.type === 'won');
        break;
    }
  }

  private cloudEffect(slot: 'primary' | 'secondary'): string | undefined {
    const a = this.character.abilities[slot];
    return a.kind === 'cloud' ? a.effect : undefined;
  }

  private draw(time: number): void {
    const s = this.state;
    const reduced = settings().reducedEffects;
    this.snail.setPosition(s.snail.pos.x, s.snail.pos.y).setRotation(s.snail.heading);
    this.aura.setPosition(s.snail.pos.x, s.snail.pos.y).setAlpha(s.camouflage > 0 ? 0.1 : 0.4);
    this.shadows.forEach((img, i) => {
      const owner = i === 0 ? this.snail : this.fishSprites.get(s.fish[i - 1]!.id);
      const gone = i > 0 && s.fish[i - 1]!.mode === 'captured';
      img.setVisible(!!owner && !gone);
      if (owner) img.setPosition(owner.x + 5, owner.y + (i === 0 ? 9 : 14));
    });
    this.snail.setAlpha(
      s.snail.stunned > 0 && Math.floor(time / 120) % 2 === 0 ? 0.4 : s.camouflage > 0 ? 0.5 : 1,
    );
    // The octopus threat sprite is drawn facing "up"; the shark and orca, like the player
    // sprites, face right, so only the octopus needs the extra quarter turn.
    const threatRotationOffset = this.character.threat === 'octopus' ? Math.PI / 2 : 0;
    const pod = [s.predator, ...s.pack];
    pod.forEach((o, i) => {
      const sprite = this.threatSprites[i];
      const icon = this.threatIcons[i];
      if (!sprite || !icon) return;
      sprite.setPosition(o.pos.x, o.pos.y).setRotation(o.heading + threatRotationOffset);
      sprite.setAlpha(o.mode === 'retreat' ? 0.6 : 1);
      icon
        .setPosition(o.pos.x, o.pos.y - 34)
        .setText(o.mode === 'chase' ? '!!' : o.awareness > 0.3 ? '?' : '');
    });

    const g = this.fx;
    g.clear();
    const accent = this.character.palette.cloud;

    // Venom clouds. Each type has its own pattern (shape cue, not just colour):
    // insulin = dots, override = crosses, dampen = rippling rings.
    for (const c of s.clouds) {
      const fade = 1 - c.age / c.life;
      const color = c.effect === 'override' ? CLOUD_COLORS.override : accent;
      g.fillStyle(color, 0.14 * fade);
      g.fillCircle(c.pos.x, c.pos.y, c.radius);
      g.lineStyle(2, color, 0.5 * fade);
      g.strokeCircle(c.pos.x, c.pos.y, c.radius);
      if (c.effect === 'dampen') {
        for (let k = 1; k <= 3; k++) {
          const r = (c.radius * ((k / 3 + (reduced ? 0 : time / 3000)) % 1)) | 0;
          g.lineStyle(1, 0xffffff, 0.3 * fade);
          g.strokeCircle(c.pos.x, c.pos.y, r);
        }
        continue;
      }
      g.fillStyle(0xffffff, 0.35 * fade);
      for (let i = 0; i < 10; i++) {
        const a = i * 0.63 + (reduced ? 0 : time / 2000);
        const r = c.radius * (0.3 + (0.5 * ((i * 37) % 10)) / 10);
        const x = c.pos.x + Math.cos(a) * r;
        const y = c.pos.y + Math.sin(a) * r;
        if (c.effect === 'insulin') g.fillCircle(x, y, 3);
        else {
          g.fillRect(x - 4, y - 1, 8, 2);
          g.fillRect(x - 1, y - 4, 2, 8);
        }
      }
    }

    this.drawAimPreview(g);

    // Strike flashes: a jagged harpoon line, stylised (no literal electricity).
    this.flashes = this.flashes.filter((f) => f.until > this.time.now);
    for (const f of this.flashes) {
      g.lineStyle(f.hit ? 3 : 2, f.hit ? 0xffe9a8 : 0xffffff, f.hit ? 1 : 0.5);
      g.beginPath();
      g.moveTo(f.from.x, f.from.y);
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        g.lineTo(
          f.from.x + (f.to.x - f.from.x) * t + (i % 2 ? 6 : -6),
          f.from.y + (f.to.y - f.from.y) * t + (i % 2 ? -6 : 6),
        );
      }
      g.lineTo(f.to.x, f.to.y);
      g.strokePath();
    }

    // Pursuit (Glaucus): a solid, fading-with-time-left line to the squid being chased, instead
    // of a single strike flash — there's no single aimed shot to show.
    if (s.pursuit) {
      const f = s.fish.find((x) => x.id === s.pursuit?.fishId);
      if (f) {
        const left = Math.max(0, Math.min(1, (s.pursuit.until - s.time) / 2));
        g.lineStyle(3, accent, 0.3 + 0.5 * left);
        g.lineBetween(s.snail.pos.x, s.snail.pos.y, f.pos.x, f.pos.y);
      }
    }

    // Tether: dashed line from proboscis to the struck fish; lock = spinning ring.
    if (s.tether) {
      const f = s.fish.find((x) => x.id === s.tether?.fishId);
      if (f) {
        const steps = 12;
        g.lineStyle(2, 0xffe9a8, 0.9);
        for (let i = 0; i < steps; i += 2) {
          const a = i / steps;
          const b = (i + 1) / steps;
          g.lineBetween(
            s.snail.pos.x + (f.pos.x - s.snail.pos.x) * a,
            s.snail.pos.y + (f.pos.y - s.snail.pos.y) * a,
            s.snail.pos.x + (f.pos.x - s.snail.pos.x) * b,
            s.snail.pos.y + (f.pos.y - s.snail.pos.y) * b,
          );
        }
        if (f.lock > 0.1) {
          g.lineStyle(3, accent, 0.4 + 0.6 * f.lock);
          const spin = reduced ? 0 : time / 300;
          for (let k = 0; k < 4; k++) {
            g.beginPath();
            g.arc(f.pos.x, f.pos.y, 20, spin + k * 1.57, spin + k * 1.57 + 0.9);
            g.strokePath();
          }
        }
      }
    }

    // Fish: posture (wobble, stillness), icons, and capture brackets communicate state.
    for (const f of s.fish) {
      const sprite = this.fishSprites.get(f.id);
      const icon = this.fishIcons.get(f.id);
      if (!sprite || !icon || f.mode === 'captured') continue;
      const wobble = f.mode === 'impaired' && !reduced ? Math.sin(time / 120 + f.id) * 0.5 : 0;
      const twitch =
        (f.mode === 'immobilized' || f.mode === 'tethered') && !reduced
          ? Math.sin(time / 40 + f.id) * 0.15
          : 0;
      sprite.setPosition(f.pos.x, f.pos.y).setRotation(f.heading + wobble + twitch);
      sprite.setAlpha(f.responsiveness < 0.6 ? 0.75 : 1);
      const catchable = isCatchable(s, f);
      icon.setPosition(f.pos.x, f.pos.y - 22);
      icon.setText(
        catchable
          ? ''
          : f.mode === 'fleeing'
            ? '!'
            : f.mode === 'immobilized'
              ? 'x'
              : f.mode === 'impaired'
                ? '~'
                : f.responsiveness < 0.6
                  ? 'z'
                  : f.mode === 'alert'
                    ? '?'
                    : '',
      );
      if (catchable) {
        const r = 16 + (reduced ? 0 : Math.sin(time / 150) * 2);
        g.lineStyle(2, 0xffffff, 0.9);
        g.strokeRect(f.pos.x - r, f.pos.y - r, r * 2, r * 2);
      }
    }
  }

  private drawAimPreview(g: Phaser.GameObjects.Graphics): void {
    const s = this.state;
    const p = this.input.activePointer;
    // The aimed ability isn't always primary (Cipher's Pounce is secondary), so find whichever
    // slot actually needs a cursor. Pursuit (Glaucus) has no cursor aim at all — it locks onto
    // the nearest target automatically — so it draws no preview here.
    const slot = this.slotOfKind('cloud') ?? this.slotOfKind('strike');
    const aimed = slot ? this.character.abilities[slot] : null;
    const dx = p.worldX - s.snail.pos.x;
    const dy = p.worldY - s.snail.pos.y;
    const d = Math.hypot(dx, dy) || 1;
    // On touch screens the reticle from TouchControls shows the aim instead.
    if (!this.touch && aimed?.kind === 'cloud') {
      const k = d > aimed.range ? aimed.range / d : 1;
      g.lineStyle(1, 0xffffff, 0.12);
      g.strokeCircle(s.snail.pos.x, s.snail.pos.y, aimed.range);
      g.lineStyle(2, 0xffffff, 0.35);
      g.strokeCircle(s.snail.pos.x + dx * k, s.snail.pos.y + dy * k, aimed.radius);
    } else if (!this.touch && aimed?.kind === 'strike' && !s.tether) {
      const k = d > aimed.range ? aimed.range / d : 1;
      const ax = s.snail.pos.x + dx * k;
      const ay = s.snail.pos.y + dy * k;
      const locked = s.fish.some(
        (f) =>
          f.mode !== 'captured' &&
          Math.hypot(f.pos.x - ax, f.pos.y - ay) <= aimed.aimTolerance &&
          Math.hypot(f.pos.x - s.snail.pos.x, f.pos.y - s.snail.pos.y) <= aimed.range,
      );
      g.lineStyle(1, 0xffffff, 0.12);
      g.strokeCircle(s.snail.pos.x, s.snail.pos.y, aimed.range);
      g.lineStyle(2, locked ? 0xffe9a8 : 0xffffff, locked ? 1 : 0.4);
      g.strokeCircle(ax, ay, aimed.aimTolerance);
      g.lineBetween(ax - 8, ay, ax + 8, ay);
      g.lineBetween(ax, ay - 8, ax, ay + 8);
    }
    const cap = this.character.abilities.capture;
    if (cap.kind === 'engulf') {
      g.lineStyle(2, this.character.palette.accent, 0.25);
      g.strokeCircle(s.snail.pos.x, s.snail.pos.y, cap.radius);
    }
  }

  private pauseHunt(): void {
    if (this.ended) return;
    this.scene.launch('Pause', { characterId: this.character.id });
    this.scene.pause();
  }

  private finish(won: boolean): void {
    if (this.ended) return;
    this.ended = true;
    this.sfx(won ? 'win' : 'lose');
    const s = this.state;
    this.time.delayedCall(won ? 900 : 300, () => {
      this.scene.start('Results', {
        won,
        characterId: this.character.id,
        captured: s.captured,
        seconds: s.time,
        venomSpent: s.venom.spent,
        capturedSchools: s.capturedIds.map((id) => s.fish.find((f) => f.id === id)?.school ?? 0),
      });
    });
  }
}
