import Phaser from 'phaser';
import { sound } from '../audio/Sound';
import { PALETTE } from '../config/gameConfig';
import { discover, progress, recordBest } from '../config/progress';
import { SCALES, type ScaleId } from '../content/organisms';
import { JOURNAL_ENTRIES } from '../content/journal';
import { roundFor } from '../levels/oneDropRounds';
import { organismTextureKey } from '../render/art';
import {
  accuracy,
  capture,
  createOneDrop,
  markUnknown,
  stepOneDrop,
  type OneDropEvent,
  type OneDropState,
  type Particle,
  type ParticleKind,
} from '../systems/oneDrop';
import { announce } from '../ui/announce';
import { eyepiece } from '../render/ocean';
import { Button } from '../ui/Button';
import { shouldPlayTutorial, startCoach } from '../ui/Coach';
import { burst, ring, shake } from '../ui/fx';
import { TEXT_STYLES } from '../ui/text';

const KIND_COLOR: Record<ParticleKind, number> = {
  target: PALETTE.mint,
  nonTarget: PALETTE.glacier,
  artifact: PALETTE.coral,
  unknown: PALETTE.amber,
};

interface Sprite {
  /** A stroke-only ring behind the species sprite, carrying the existing kind-color cue
   * (coral for artifacts, ice otherwise) exactly as the old plain-circle sprite's border did —
   * see docs/ACCESSIBILITY.md ("particle kinds pair color with stroke style"). */
  ring: Phaser.GameObjects.Arc;
  /** The species-specific sprite (src/render/art.ts), tinted with the kind color so
   * classification still reads at a glance on top of the added species identity. */
  body: Phaser.GameObjects.Image;
  mark: Phaser.GameObjects.Arc;
  markLabel: Phaser.GameObjects.Text;
}

/** The microscope field is drawn larger than the simulation, so fingers can hit it. */
const ZOOM = 1.32;
const BIG = 1.9;

/**
 * ONE DROP: a round of microscope-field documentation. Tap (or select + Enter) a particle to
 * claim it as the round's target; tap its small "?" badge (or select + U) to document it as an
 * ambiguous observation instead of guessing. Both are legitimate scientific calls — only a wrong
 * capture breaks the combo, never an honest "unknown."
 */
export class OneDropScene extends Phaser.Scene {
  private state!: OneDropState;
  private scaleId!: ScaleId;
  private sprites = new Map<number, Sprite>();
  private center!: { x: number; y: number };
  private hud!: {
    score: Phaser.GameObjects.Text;
    combo: Phaser.GameObjects.Text;
    objective: Phaser.GameObjects.Text;
    time: Phaser.GameObjects.Text;
  };
  private selected: number | null = null;
  private selectRing!: Phaser.GameObjects.Arc;
  private ended = false;
  private held = false;
  private speedMul = 1;
  private campaignIndex: number | undefined;

  constructor() {
    super('OneDrop');
  }

  create(data: { scaleId: ScaleId; campaignIndex?: number }): void {
    this.scaleId = data.scaleId;
    this.campaignIndex = data.campaignIndex;
    this.ended = false;
    this.selected = null;
    this.sprites.clear();
    this.speedMul = progress().relaxedMicroscopy ? 0.65 : 1;

    const info = SCALES[this.scaleId];
    const config = roundFor(this.scaleId, 10, 45);
    this.state = createOneDrop(config, Math.floor(Math.random() * 1e9));

    const { width, height } = this.scale;
    this.center = { x: width / 2, y: height / 2 + 14 };
    this.cameras.main.setBackgroundColor(PALETTE.midnight).fadeIn(200);

    this.held = false;
    const tone = { drop: 0x2f7f9c, microbial: 0x1f5f3f, viral: 0x3a2f78 }[this.scaleId as string];
    eyepiece(this, this.center.x, this.center.y, config.fieldRadius * ZOOM, tone ?? 0x1f5f7c);
    // The wanted card: what to look for, as a picture.
    const wx = width - 130;
    this.add
      .rectangle(wx, 250, 200, 220, PALETTE.ink, 0.85)
      .setStrokeStyle(3, PALETTE.mint)
      .setRounded(18);
    this.add.text(wx, 168, 'FIND', { ...TEXT_STYLES.hud, color: PALETTE.textMint }).setOrigin(0.5);
    this.add
      .image(wx, 258, organismTextureKey(config.objective.targetTypeId))
      .setDisplaySize(110, 110)
      .setTint(KIND_COLOR.target);

    this.selectRing = this.add
      .circle(0, 0, 10)
      .setStrokeStyle(3, PALETTE.ice, 0.9)
      .setVisible(false);

    this.hud = {
      score: this.add.text(24, 24, '', { ...TEXT_STYLES.title, fontSize: '40px' }),
      combo: this.add.text(24, 76, '', { ...TEXT_STYLES.title, color: PALETTE.textGold }),
      objective: this.add
        .text(wx, 336, '', { ...TEXT_STYLES.hud, color: PALETTE.textMint })
        .setOrigin(0.5),
      time: this.add.text(width / 2, 18, '', TEXT_STYLES.hud).setOrigin(0.5, 0),
    };

    new Button(this, width - 60, 44, 80, 64, 'II', () => this.pause());
    this.input.keyboard?.addKey('R').on('down', () => this.scene.restart(data));
    const esc = this.input.keyboard?.addKey('ESC');
    const pKey = this.input.keyboard?.addKey('P');
    esc?.on('down', () => this.pause());
    pKey?.on('down', () => this.pause());
    this.input.keyboard?.on('keydown-TAB', (e: KeyboardEvent) => {
      e.preventDefault();
      this.cycleSelection();
    });
    for (const k of ['ENTER', 'SPACE'])
      this.input.keyboard?.on(`keydown-${k}`, () => this.resolveSelected('capture'));
    for (const k of ['U', 'E'])
      this.input.keyboard?.on(`keydown-${k}`, () => this.resolveSelected('unknown'));
    this.input.keyboard?.on('keydown-N', () => this.cycleSelection());

    sound.playSong('drop');
    announce(`${info.name}. Document ${config.objective.count} targets before time runs out.`);

    this.refreshHud();
    this.maybeTutorial();
  }

  private maybeTutorial(): void {
    if (!shouldPlayTutorial('onedrop')) return;
    this.held = true;
    const s = this.state;
    const find = (kind: string) => {
      const p = s.particles.find((x) => x.alive && x.kind === kind);
      return p
        ? { x: this.center.x + p.x * ZOOM, y: this.center.y + p.y * ZOOM, r: p.radius * BIG + 18 }
        : null;
    };
    let before = 0;
    startCoach(this, {
      id: 'onedrop',
      offset: 70,
      skipAt: { x: 290, y: 130 },
      steps: [
        {
          text: { touch: 'Find it. Tap it!', keys: 'Find it. Click it, or TAB then ENTER' },
          target: () => find('target'),
          done: () => s.captured >= 1,
        },
        {
          text: 'Again! Build a combo',
          target: () => find('target'),
          done: () => s.captured >= 2,
        },
        {
          text: { touch: 'Can’t tell? Tap its ?', keys: 'Can’t tell? Click its ?, or press U' },
          enter: () => (before = s.unknownsDocumented),
          target: () => find('unknown'),
          done: () => s.unknownsDocumented > before,
        },
      ],
      onEnd: () => (this.held = false),
    });
  }

  private pause(): void {
    this.scene.pause();
    this.scene.launch('Pause', {
      returnTo: 'OneDrop',
      returnData: {
        scaleId: this.scaleId,
        ...(this.campaignIndex === undefined ? {} : { campaignIndex: this.campaignIndex }),
      },
    });
  }

  override update(_time: number, deltaMs: number): void {
    if (this.ended) return;
    const dt = (deltaMs / 1000) * this.speedMul;
    if (this.held) {
      this.state.time = Math.min(this.state.time, 0.5);
    }
    const events = stepOneDrop(this.state, dt);
    this.syncSprites();
    this.handleEvents(events);
    this.refreshHud();
    if (
      this.selected !== null &&
      !this.state.particles.some((p) => p.id === this.selected && p.alive)
    ) {
      this.selected = null;
      this.selectRing.setVisible(false);
    } else if (this.selected !== null) {
      const p = this.state.particles.find((x) => x.id === this.selected);
      if (p) this.selectRing.setPosition(this.center.x + p.x * ZOOM, this.center.y + p.y * ZOOM);
    }
  }

  private syncSprites(): void {
    const live = new Set<number>();
    for (const p of this.state.particles) {
      if (!p.alive) continue;
      live.add(p.id);
      let s = this.sprites.get(p.id);
      if (!s) {
        s = this.makeSprite(p);
        this.sprites.set(p.id, s);
      }
      const x = this.center.x + p.x * ZOOM;
      const y = this.center.y + p.y * ZOOM;
      s.ring.setPosition(x, y);
      s.body.setPosition(x, y);
      s.mark.setPosition(x + p.radius * BIG * 0.95, y - p.radius * BIG * 0.95);
      s.markLabel.setPosition(s.mark.x, s.mark.y);
    }
    for (const [id, s] of this.sprites) {
      if (!live.has(id)) {
        s.ring.destroy();
        s.body.destroy();
        s.mark.destroy();
        s.markLabel.destroy();
        this.sprites.delete(id);
      }
    }
  }

  private makeSprite(p: Particle): Sprite {
    const color = KIND_COLOR[p.kind];
    const x = this.center.x + p.x * ZOOM;
    const y = this.center.y + p.y * ZOOM;

    const ring = this.add
      .circle(x, y, p.radius * BIG + 3, 0x000000, 0)
      .setStrokeStyle(2, p.kind === 'artifact' ? PALETTE.coral : PALETTE.ice, 0.7);

    const body = this.add
      .image(x, y, organismTextureKey(p.typeId))
      .setDisplaySize(p.radius * BIG * 2, p.radius * BIG * 2)
      .setTint(color)
      .setAlpha(p.kind === 'unknown' ? 0.55 : 1)
      .setInteractive({ useHandCursor: true });
    body.on('pointerup', () => this.capture(p.id));

    const mark = this.add.circle(
      body.x + p.radius * BIG * 0.95,
      body.y - p.radius * BIG * 0.95,
      16,
      PALETTE.ink,
      0.92,
    );
    mark.setStrokeStyle(2, PALETTE.amber, 1);
    mark.setInteractive({ useHandCursor: true });
    mark.on('pointerup', () => this.documentUnknown(p.id));
    const markLabel = this.add
      .text(mark.x, mark.y, '?', {
        ...TEXT_STYLES.small,
        color: PALETTE.textAmber,
        fontSize: '22px',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    return { ring, body, mark, markLabel };
  }

  private hit = { x: 0, y: 0 };

  private aim(id: number): void {
    const p = this.state.particles.find((x) => x.id === id);
    if (p) this.hit = { x: this.center.x + p.x * ZOOM, y: this.center.y + p.y * ZOOM };
  }

  private capture(id: number): void {
    if (this.ended) return;
    sound.unlock();
    this.aim(id);
    const events = capture(this.state, id);
    this.handleEvents(events);
  }

  private documentUnknown(id: number): void {
    if (this.ended) return;
    sound.unlock();
    this.aim(id);
    const events = markUnknown(this.state, id);
    this.handleEvents(events);
  }

  private cycleSelection(): void {
    const live = this.state.particles.filter((p) => p.alive);
    if (live.length === 0) return;
    const idx = live.findIndex((p) => p.id === this.selected);
    const next = live[(idx + 1) % live.length]!;
    this.selected = next.id;
    this.selectRing
      .setVisible(true)
      .setRadius(next.radius * BIG + 8)
      .setPosition(this.center.x + next.x * ZOOM, this.center.y + next.y * ZOOM);
    announce(`Selected a ${next.kind === 'target' ? 'possible target' : 'particle'}.`);
  }

  private resolveSelected(action: 'capture' | 'unknown'): void {
    if (this.selected === null) return;
    if (action === 'capture') this.capture(this.selected);
    else this.documentUnknown(this.selected);
  }

  private handleEvents(events: OneDropEvent[]): void {
    for (const e of events) {
      if (e.type === 'captured') {
        sound.play('capture');
        if (e.combo > 1) sound.play('combo');
        if (e.typeId in JOURNAL_ENTRIES) discover(e.typeId, 2);
        this.popup(`+${e.points}`, PALETTE.textMint, this.hit.x, this.hit.y - 20);
        ring(this, this.hit.x, this.hit.y, PALETTE.mint, 70);
        burst(this, this.hit.x, this.hit.y, [PALETTE.mint, PALETTE.ice], 12 + e.combo * 3, {
          speed: 200,
        });
      } else if (e.type === 'wrong') {
        sound.play('miss');
        this.popup('Nope!', PALETTE.textCoral, this.hit.x, this.hit.y - 20);
        shake(this, 100, 0.004);
      } else if (e.type === 'documentedUnknown') {
        sound.play('discover');
        this.popup('Good call!', PALETTE.textAmber, this.hit.x, this.hit.y - 20);
        ring(this, this.hit.x, this.hit.y, PALETTE.amber, 70);
        announce('Documented as an uncertain observation.');
      } else if (e.type === 'missedUnknown') {
        this.popup('Noted', PALETTE.textDim, this.center.x, this.center.y - 200);
      } else if (e.type === 'won' || e.type === 'lost') {
        this.finish(e.type === 'won');
      }
    }
  }

  private popup(text: string, color: string, x: number, y: number): void {
    const t = this.add
      .text(x, y, text, {
        ...TEXT_STYLES.title,
        fontSize: '34px',
        color,
        stroke: '#03090f',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(20);
    this.tweens.add({
      targets: t,
      y: y - 40,
      alpha: 0,
      duration: 700,
      onComplete: () => t.destroy(),
    });
  }

  private refreshHud(): void {
    this.hud.score.setText(`${this.state.score}`);
    this.hud.combo.setText(this.state.combo > 1 ? `×${this.state.combo}` : '');
    this.hud.objective.setText(`${this.state.captured} / ${this.state.config.objective.count}`);
    const remaining = Math.max(0, this.state.config.durationSeconds - this.state.time);
    this.hud.time.setText(`${remaining.toFixed(0)}s`);
  }

  private finish(won: boolean): void {
    if (this.ended) return;
    this.ended = true;
    sound.stopSong();
    sound.play(won ? 'win' : 'lose');
    const stars = won ? (accuracy(this.state) > 0.85 ? 3 : accuracy(this.state) > 0.6 ? 2 : 1) : 0;
    recordBest(this.state.config.id, this.state.score, stars);
    announce(won ? 'Sample documented.' : 'Time ran out.');
    this.time.delayedCall(400, () =>
      this.scene.start('OneDropResults', {
        scaleId: this.scaleId,
        won,
        score: this.state.score,
        captured: this.state.captured,
        objective: this.state.config.objective.count,
        accuracy: accuracy(this.state),
        unknownsDocumented: this.state.unknownsDocumented,
        bestCombo: this.state.bestCombo,
        stars,
        campaignIndex: this.campaignIndex,
      }),
    );
  }
}
