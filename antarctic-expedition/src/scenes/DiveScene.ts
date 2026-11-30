import Phaser from 'phaser';
import { sound } from '../audio/Sound';
import { discover } from '../config/progress';
import { PALETTE } from '../config/gameConfig';
import { WILDLIFE } from '../content/wildlife';
import { diveRoundFor } from '../levels/diveRounds';
import { ANIMAL_WIDTH, animalTexture, diverTexture, underIce } from '../render/ocean';
import {
  collectSample,
  createDive,
  stepDive,
  takePhoto,
  totalPhotoScore,
  type DiveEvent,
  type DiveState,
  type WildlifeInstance,
} from '../systems/dive';
import { announce } from '../ui/announce';
import { Button } from '../ui/Button';
import { shouldPlayTutorial, startCoach } from '../ui/Coach';
import { burst, fxBudget, light, ring } from '../ui/fx';
import { isPhone } from '../ui/mobile';
import { TEXT_STYLES } from '../ui/text';
import type { ScaleId } from '../content/organisms';

interface DiveSprite {
  /** The species-specific sprite (src/render/art.ts). */
  body: Phaser.GameObjects.Image;
  /** Mood border, stroke-only, sized around the body — carries the existing idle/alert/fleeing
   * cue that used to live on the body circle's own stroke. */
  moodRing: Phaser.GameObjects.Arc;
  label: Phaser.GameObjects.Text;
  phase: number;
}

const MOOD_BORDER: Record<WildlifeInstance['mood'], number> = {
  idle: PALETTE.ice,
  alert: PALETTE.amber,
  fleeing: PALETTE.coral,
};

/**
 * DIVE: the diver swims a field of view, photographing wildlife and (optionally) collecting one
 * water sample. Approach fast and close and an animal flees instead of posing; the ideal
 * framing distance is shown as a ring once something is in range. The sample collected here
 * decides the specimen mix in the ONE DROP round that follows (see DiveResultsScene).
 */
export class DiveScene extends Phaser.Scene {
  private state!: DiveState;
  private nextScale!: ScaleId;
  private origin!: { x: number; y: number };
  private diverSprite!: Phaser.GameObjects.Image;
  private lamp!: Phaser.GameObjects.Image;
  private held = false;
  private t = 0;
  private bubbleTimer = 0;
  private sampleButton!: Button;
  private swimPointer: Phaser.Input.Pointer | null = null;
  private frameRing!: Phaser.GameObjects.Arc;
  private sampleMarker!: Phaser.GameObjects.Arc;
  private sprites = new Map<number, DiveSprite>();
  private hud!: {
    battery: Phaser.GameObjects.Text;
    time: Phaser.GameObjects.Text;
    photos: Phaser.GameObjects.Text;
    sample: Phaser.GameObjects.Text;
  };
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<'w' | 'a' | 's' | 'd', Phaser.Input.Keyboard.Key>;
  private ended = false;
  private campaignIndex: number | undefined;

  constructor() {
    super('Dive');
  }

  create(data: { id?: string; name?: string; nextScale: ScaleId; campaignIndex?: number }): void {
    this.nextScale = data.nextScale;
    this.campaignIndex = data.campaignIndex;
    this.ended = false;
    this.sprites.clear();

    const config = diveRoundFor(data.id ?? 'dive-arcade', data.name ?? 'DIVE', this.nextScale);
    this.state = createDive(config, Math.floor(Math.random() * 1e9));

    const { width, height } = this.scale;
    this.origin = { x: (width - config.fieldWidth) / 2, y: 96 };
    this.held = false;
    this.t = 0;
    this.swimPointer = null;
    this.cameras.main.setBackgroundColor(PALETTE.midnight).fadeIn(200);
    underIce(this, 1 + ((this.campaignIndex ?? 0) % 4));

    const sx = this.origin.x + config.sampleSite.x;
    const sy = this.origin.y + config.sampleSite.y;
    light(this, sx, sy, PALETTE.mint, config.sampleSite.radius * 1.5, 0.45).setDepth(0);
    this.sampleMarker = this.add
      .circle(sx, sy, config.sampleSite.radius, PALETTE.mint, 0.08)
      .setStrokeStyle(4, PALETTE.mint, 0.9);
    if (fxBudget() > 0)
      this.tweens.add({
        targets: this.sampleMarker,
        scale: 1.1,
        alpha: 0.6,
        duration: 900,
        yoyo: true,
        repeat: -1,
      });
    this.add
      .text(sx, sy, '💧', { ...TEXT_STYLES.title, fontSize: '40px', padding: { y: 8 } })
      .setOrigin(0.5);

    this.frameRing = this.add.circle(0, 0, 10).setStrokeStyle(2, PALETTE.ice, 0.0);
    this.lamp = light(this, 0, 0, 0xfff3c8, 150, 0.4).setDepth(1);
    this.diverSprite = this.add.image(0, 0, diverTexture(this)).setScale(0.72).setDepth(3);

    const hud = { ...TEXT_STYLES.hud, stroke: '#04141f', strokeThickness: 6 };
    this.hud = {
      battery: this.add.text(24, 20, '', hud).setDepth(10),
      time: this.add
        .text(width / 2, 20, '', hud)
        .setOrigin(0.5, 0)
        .setDepth(10),
      photos: this.add.text(24, 54, '', hud).setDepth(10),
      sample: this.add
        .text(width / 2, 54, '', { ...hud, color: PALETTE.textMint })
        .setOrigin(0.5, 0)
        .setDepth(10),
    };
    const big = isPhone() ? 150 : 116;
    const photo = new Button(
      this,
      width - big / 2 - 24,
      height - big / 2 - 24,
      big,
      big,
      '📷',
      () => this.shoot(),
    );
    photo.bg.setRounded(big / 2);
    photo.label.setFontSize(52).setPadding(0, 10);
    this.sampleButton = new Button(
      this,
      width - big * 1.5 - 54,
      height - big / 2 - 24,
      big,
      big,
      '💧',
      () => this.sample(),
    );
    this.sampleButton.bg.setRounded(big / 2);
    this.sampleButton.label.setFontSize(52).setPadding(0, 10);
    new Button(this, width - 60, 44, 80, 64, 'II', () => this.pause());

    // Touch or mouse: hold anywhere to swim there. Farther away = faster, so a near hold is gentle.
    this.input.on(
      'pointerdown',
      (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
        sound.unlock();
        if (over.length === 0) this.swimPointer = p;
      },
    );
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.swimPointer === p) this.swimPointer = null;
    });

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = {
      w: this.input.keyboard!.addKey('W'),
      a: this.input.keyboard!.addKey('A'),
      s: this.input.keyboard!.addKey('S'),
      d: this.input.keyboard!.addKey('D'),
    };
    this.input.keyboard!.addKey('SPACE').on('down', () => this.shoot());
    this.input.keyboard!.addKey('ENTER').on('down', () => this.shoot());
    this.input.keyboard!.addKey('E').on('down', () => this.sample());
    this.input.keyboard!.addKey('F').on('down', () => this.sample());
    this.input.keyboard!.addKey('R').on('down', () => this.scene.restart(data));
    this.input.keyboard!.addKey('ESC').on('down', () => this.pause());
    this.input.keyboard!.addKey('P').on('down', () => this.pause());

    sound.playSong('dive');
    announce(`${data.name ?? 'DIVE'}. Photograph wildlife and find the water sample site.`);
    this.refreshHud();
    this.sync(0);
    this.maybeTutorial();
  }

  /** First dive: the clock and battery wait while the player learns. */
  private maybeTutorial(): void {
    if (!shouldPlayTutorial('dive')) return;
    this.held = true;
    const s = this.state;
    const at = { x: s.diverX, y: s.diverY };
    const animal = () => s.wildlife.find((w) => w.speciesId === 'adeliePenguin') ?? s.wildlife[0];
    s.wildlife.push({
      id: s.nextId++,
      speciesId: 'adeliePenguin',
      x: s.diverX + 330,
      y: s.diverY - 60,
      heading: 0,
      mood: 'idle',
      behaviorActive: false,
      behaviorTimer: 99,
      wanderTimer: 99,
    });
    const point = () => {
      const w = animal();
      return w ? { x: this.origin.x + w.x, y: this.origin.y + w.y, r: 70 } : null;
    };
    startCoach(this, {
      id: 'dive',
      edge: 'top',
      offset: 150,
      skipAt: { x: this.scale.width - 116, y: 16 },
      steps: [
        {
          text: {
            touch: 'Hold to swim there',
            keys: 'Arrows or WASD to swim',
            pad: 'Stick to swim',
          },
          done: () => Math.hypot(s.diverX - at.x, s.diverY - at.y) > 60,
        },
        {
          text: { touch: 'Get close. Tap 📷', keys: 'Get close. SPACE takes a photo' },
          target: point,
          done: () => s.photos.length > 0,
        },
        {
          text: { touch: 'Grab some water. Tap 💧', keys: 'Swim to the water. Press E' },
          target: () => ({ x: this.sampleMarker.x, y: this.sampleMarker.y, r: 80 }),
          done: () => s.sampleCollected,
        },
      ],
      onEnd: () => (this.held = false),
    });
  }

  private pause(): void {
    this.scene.pause();
    this.scene.launch('Pause', {
      returnTo: 'Dive',
      returnData: {
        id: this.state.config.id,
        name: this.state.config.name,
        nextScale: this.nextScale,
        ...(this.campaignIndex === undefined ? {} : { campaignIndex: this.campaignIndex }),
      },
    });
  }

  override update(_time: number, deltaMs: number): void {
    if (this.ended) return;
    const dt = Math.min(0.05, deltaMs / 1000);
    this.t += dt;
    let mx = 0;
    let my = 0;
    if (this.cursors.left.isDown || this.wasd.a.isDown) mx -= 1;
    if (this.cursors.right.isDown || this.wasd.d.isDown) mx += 1;
    if (this.cursors.up.isDown || this.wasd.w.isDown) my -= 1;
    if (this.cursors.down.isDown || this.wasd.s.isDown) my += 1;

    const pad = this.input.gamepad?.pad1;
    if (pad && Math.hypot(pad.leftStick.x, pad.leftStick.y) > 0.2) {
      mx = pad.leftStick.x;
      my = pad.leftStick.y;
    }
    if (this.swimPointer?.isDown && mx === 0 && my === 0) {
      const dx = this.swimPointer.x - (this.origin.x + this.state.diverX);
      const dy = this.swimPointer.y - (this.origin.y + this.state.diverY);
      const d = Math.hypot(dx, dy);
      if (d > 14) {
        const speed = Math.min(1, d / 220);
        mx = (dx / d) * speed;
        my = (dy / d) * speed;
      }
    }
    if (this.held) {
      this.state.time = 0;
      this.state.battery = this.state.config.battery;
    }
    const events = stepDive(this.state, dt, mx, my);
    if (Math.abs(mx) > 0.05) this.diverSprite.setFlipX(mx < 0);
    this.sync(dt);
    this.handleEvents(events);
    this.refreshHud();
  }

  private sync(dt: number): void {
    const dx = this.origin.x + this.state.diverX;
    const dy = this.origin.y + this.state.diverY;
    const sway = fxBudget() > 0 ? Math.sin(this.t * 2.4) * 3 : 0;
    this.diverSprite.setPosition(dx, dy + sway).setAngle(sway);
    this.lamp.setPosition(dx + (this.diverSprite.flipX ? -70 : 70), dy + sway);
    this.bubbleTimer -= dt;
    if (this.bubbleTimer <= 0 && fxBudget() > 0) {
      this.bubbleTimer = 0.35;
      this.bubble(dx + (this.diverSprite.flipX ? -26 : 26), dy - 12);
    }

    const live = new Set<number>();
    let nearest: WildlifeInstance | null = null;
    let nearestDist = Infinity;
    for (const w of this.state.wildlife) {
      live.add(w.id);
      let s = this.sprites.get(w.id);
      if (!s) {
        s = this.makeSprite(w);
        this.sprites.set(w.id, s);
      }
      const species = WILDLIFE[w.speciesId]!;
      const x = this.origin.x + w.x;
      const y = this.origin.y + w.y;
      const wave = fxBudget() > 0 ? Math.sin(this.t * 3 + s.phase) : 0;
      s.body.setPosition(x, y + wave * 4).setAngle(wave * 4);
      s.body.setFlipX(Math.cos(w.heading) < 0);
      s.moodRing.setPosition(x, y);
      s.moodRing.setStrokeStyle(3, MOOD_BORDER[w.mood], w.mood === 'idle' ? 0 : 0.8);
      s.label.setPosition(x, y - s.body.displayHeight * 0.62);
      s.label.setText(
        w.mood === 'fleeing' ? '!!' : w.mood === 'alert' ? '!' : w.behaviorActive ? '♪' : '',
      );

      const d = Math.hypot(w.x - this.state.diverX, w.y - this.state.diverY);
      if (d < species.idealDistance * 2 && d < nearestDist) {
        nearest = w;
        nearestDist = d;
      }
    }
    for (const [id, s] of this.sprites) {
      if (!live.has(id)) {
        s.body.destroy();
        s.moodRing.destroy();
        s.label.destroy();
        this.sprites.delete(id);
      }
    }

    if (nearest) {
      const species = WILDLIFE[nearest.speciesId]!;
      this.frameRing.setPosition(this.origin.x + nearest.x, this.origin.y + nearest.y);
      this.frameRing.setRadius(species.idealDistance);
      this.frameRing.setStrokeStyle(3, PALETTE.mint, 0.55);
    } else {
      this.frameRing.setStrokeStyle(2, PALETTE.ice, 0);
    }
  }

  private makeSprite(w: WildlifeInstance): DiveSprite {
    const x = this.origin.x + w.x;
    const y = this.origin.y + w.y;
    const width = ANIMAL_WIDTH[w.speciesId] ?? 110;
    const moodRing = this.add.circle(x, y, width * 0.56, 0x000000, 0).setDepth(1);
    const body = this.add
      .image(x, y, animalTexture(this, w.speciesId))
      .setDisplaySize(width, width / 2)
      .setDepth(2);
    const label = this.add
      .text(x, y, '', {
        ...TEXT_STYLES.hud,
        fontSize: '30px',
        color: PALETTE.textAmber,
        stroke: '#04141f',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(4);
    return { body, moodRing, label, phase: w.id * 1.7 };
  }

  private bubble(x: number, y: number): void {
    const b = this.add
      .circle(x, y, 2 + Math.random() * 5)
      .setStrokeStyle(2, 0xd8fbff, 0.8)
      .setDepth(3);
    this.tweens.add({
      targets: b,
      y: y - 150 - Math.random() * 90,
      x: x + (Math.random() - 0.5) * 50,
      alpha: 0,
      duration: 1800,
      onComplete: () => b.destroy(),
    });
  }

  /** The photo develops on screen: a polaroid of what was caught, with its rating. */
  private polaroid(speciesId: string, quality: string, score: number): void {
    const rank = { poor: 0, good: 1, great: 2, exceptional: 3 }[quality] ?? 0;
    const c = this.add
      .container(this.scale.width / 2, 300)
      .setDepth(20)
      .setAngle(-5);
    const art = this.add.image(0, -14, animalTexture(this, speciesId)).setDisplaySize(200, 100);
    c.add([
      this.add.rectangle(6, 8, 250, 230, 0x000000, 0.35),
      this.add.rectangle(0, 0, 250, 230, 0xfaf6ec),
      this.add.rectangle(0, -18, 222, 150, 0x1c6380),
      art,
      this.add
        .text(0, 82, `${'★'.repeat(rank)}${'☆'.repeat(3 - rank)}  +${score}`, {
          ...TEXT_STYLES.hud,
          color: '#123d55',
        })
        .setOrigin(0.5),
    ]);
    c.setScale(fxBudget() > 0 ? 0.3 : 1);
    this.tweens.add({ targets: c, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.tweens.add({
      targets: c,
      x: 90,
      y: 110,
      scale: 0.2,
      alpha: 0,
      delay: 900,
      duration: 350,
      ease: 'Quad.easeIn',
      onComplete: () => c.destroy(),
    });
    if (rank >= 2)
      burst(this, this.scale.width / 2, 300, [0xf2c978, 0x68e3b2, 0xffffff], 30, {
        speed: 320,
        depth: 19,
      });
  }

  private shoot(): void {
    if (this.ended) return;
    sound.unlock();
    sound.play('shutter');
    const flash = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0xffffff, fxBudget() > 0 ? 0.55 : 0.12)
      .setOrigin(0)
      .setDepth(18);
    this.tweens.add({ targets: flash, alpha: 0, duration: 220, onComplete: () => flash.destroy() });
    const events = takePhoto(this.state);
    this.handleEvents(events);
  }

  private sample(): void {
    if (this.ended) return;
    sound.unlock();
    const events = collectSample(this.state);
    this.handleEvents(events);
  }

  private handleEvents(events: DiveEvent[]): void {
    for (const e of events) {
      if (e.type === 'photo') {
        sound.play(e.result.quality === 'poor' ? 'miss' : 'capture');
        this.polaroid(e.result.speciesId, e.result.quality, e.result.score);
        const qualityRank = { poor: 1, good: 2, great: 3, exceptional: 4 }[e.result.quality];
        discover(e.result.speciesId, qualityRank);
        if (e.result.disturbed) announce('That shot was blurred — the animal was fleeing.');
      } else if (e.type === 'noSubject') {
        this.popup('Too far!', PALETTE.textDim);
      } else if (e.type === 'outOfBattery') {
        sound.play('deny');
        this.popup('Battery empty', PALETTE.textCoral);
      } else if (e.type === 'disturbed') {
        announce('The animal was startled and fled.');
      } else if (e.type === 'sampleCollected') {
        sound.play('sample');
        this.popup('Got it!', PALETTE.textMint);
        ring(this, this.sampleMarker.x, this.sampleMarker.y, PALETTE.mint, 110);
        burst(this, this.sampleMarker.x, this.sampleMarker.y, PALETTE.mint, 26, { speed: 260 });
        announce('Water sample collected. It will determine the next microscope round.');
      } else if (e.type === 'surfaced') {
        this.finish();
      }
    }
  }

  private popup(text: string, color: string): void {
    const t = this.add
      .text(this.scale.width / 2, this.origin.y + 40, text, {
        ...TEXT_STYLES.title,
        color,
        stroke: '#04141f',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(20);
    this.tweens.add({
      targets: t,
      y: t.y - 30,
      alpha: 0,
      duration: 800,
      onComplete: () => t.destroy(),
    });
  }

  private refreshHud(): void {
    this.hud.battery.setText(
      `${'▮'.repeat(Math.max(0, this.state.battery))}${'▯'.repeat(Math.max(0, this.state.config.battery - this.state.battery))}`,
    );
    const site = this.state.config.sampleSite;
    const near = Math.hypot(this.state.diverX - site.x, this.state.diverY - site.y) <= site.radius;
    this.sampleButton.setVisible(near && !this.state.sampleCollected);
    const remaining = Math.max(0, this.state.config.durationSeconds - this.state.time);
    this.hud.time.setText(`${remaining.toFixed(0)}s`);
    this.hud.photos.setText(`📷 ${this.state.photos.length}`);
    this.hud.sample.setText(this.state.sampleCollected ? '💧 ✓' : '');
  }

  private finish(): void {
    if (this.ended) return;
    this.ended = true;
    sound.stopSong();
    announce('Surfaced. Expedition complete.');
    this.time.delayedCall(300, () =>
      this.scene.start('DiveResults', {
        name: this.state.config.name,
        photos: this.state.photos,
        totalScore: totalPhotoScore(this.state),
        speciesCount: this.state.speciesPhotographed.size,
        disturbanceEvents: this.state.disturbanceEvents,
        sampleCollected: this.state.sampleCollected,
        nextScale: this.nextScale,
        campaignIndex: this.campaignIndex,
      }),
    );
  }
}
