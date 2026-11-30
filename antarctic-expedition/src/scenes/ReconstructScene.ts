import Phaser from 'phaser';
import { sound } from '../audio/Sound';
import { PALETTE } from '../config/gameConfig';
import { discover, recordBest } from '../config/progress';
import { JOURNAL_ENTRIES } from '../content/journal';
import { roundFor } from '../levels/oneDropRounds';
import {
  accuracy,
  capture,
  createOneDrop,
  markUnknown,
  stepOneDrop,
  type OneDropEvent,
  type OneDropState,
  type Particle,
} from '../systems/oneDrop';
import { announce } from '../ui/announce';
import { organismTextureKey } from '../render/art';
import { eyepiece } from '../render/ocean';
import { Button } from '../ui/Button';
import { shouldPlayTutorial, startCoach } from '../ui/Coach';
import { burst, ring } from '../ui/fx';
import { TEXT_STYLES } from '../ui/text';

interface Sprite {
  frame: Phaser.GameObjects.Rectangle;
  art: Phaser.GameObjects.Image;
  mark: Phaser.GameObjects.Arc;
  markLabel: Phaser.GameObjects.Text;
}

/** The microscope field is drawn larger than the simulation, so fingers can hit it. */
const ZOOM = 1.32;
const BIG = 1.9;

/**
 * RECONSTRUCT: a cryo-EM particle-picking round. Reuses the ONE DROP engine (same four-category
 * classification, same scoring) with the molecular scale's stationary particle set — only the
 * presentation changes, to match the "pick good projections, reject noise" framing. Clearing the
 * round reveals an illustrative, deliberately simplified 3D shape, never a claimed real result.
 */
export class ReconstructScene extends Phaser.Scene {
  private state!: OneDropState;
  private sprites = new Map<number, Sprite>();
  private center!: { x: number; y: number };
  private progressBar!: Phaser.GameObjects.Rectangle;
  private progressTrack!: Phaser.GameObjects.Rectangle;
  private hud!: { score: Phaser.GameObjects.Text; time: Phaser.GameObjects.Text };
  private ended = false;
  private held = false;
  private selected = -1;
  private selectRing!: Phaser.GameObjects.Rectangle;
  private campaignIndex: number | undefined;

  constructor() {
    super('Reconstruct');
  }

  create(data: { campaignIndex?: number } = {}): void {
    this.campaignIndex = data.campaignIndex;
    this.ended = false;
    this.sprites.clear();
    const config = roundFor('molecular', 8, 50);
    this.state = createOneDrop(config, Math.floor(Math.random() * 1e9));

    const { width, height } = this.scale;
    this.center = { x: width / 2, y: height / 2 + 14 };
    this.cameras.main.setBackgroundColor(PALETTE.ink).fadeIn(200);

    eyepiece(this, this.center.x, this.center.y, config.fieldRadius * ZOOM, 0x4a5a6a);

    const barW = 420;
    this.progressTrack = this.add
      .rectangle(width / 2, 66, barW, 22, PALETTE.marine)
      .setStrokeStyle(2, PALETTE.glacier);
    this.progressBar = this.add
      .rectangle(width / 2 - barW / 2 + 2, 66, 1, 18, PALETTE.mint)
      .setOrigin(0, 0.5);

    this.hud = {
      score: this.add.text(24, 24, '', { ...TEXT_STYLES.title, fontSize: '40px' }),
      time: this.add.text(width / 2, 14, '', TEXT_STYLES.hud).setOrigin(0.5, 0),
    };

    new Button(this, width - 60, 44, 80, 64, 'II', () => this.pause());
    this.input.keyboard?.addKey('P').on('down', () => this.pause());
    this.input.keyboard?.addKey('R').on('down', () => this.scene.restart(data));

    const esc = this.input.keyboard?.addKey('ESC');
    esc?.on('down', () => this.pause());

    this.selected = -1;
    this.selectRing = this.add
      .rectangle(0, 0, 60, 60)
      .setStrokeStyle(5, PALETTE.ice)
      .setVisible(false)
      .setDepth(5);
    this.input.keyboard?.on('keydown-TAB', (e: KeyboardEvent) => {
      e.preventDefault();
      this.cycle();
    });
    this.input.keyboard?.on('keydown-N', () => this.cycle());
    for (const k of ['ENTER', 'SPACE'])
      this.input.keyboard?.on(`keydown-${k}`, () => this.pick(this.selected));
    for (const k of ['U', 'E'])
      this.input.keyboard?.on(`keydown-${k}`, () => this.flag(this.selected));
    sound.playSong('drop');
    announce(`Reconstruct. Select ${config.objective.count} clear particle projections.`);
    this.refreshHud();
    this.held = false;
    if (shouldPlayTutorial('reconstruct')) {
      this.held = true;
      const first = () => {
        const p = this.state.particles.find(
          (x) => x.alive && x.typeId === this.state.config.objective.targetTypeId,
        );
        return p
          ? { x: this.center.x + p.x * ZOOM, y: this.center.y + p.y * ZOOM, r: p.radius * BIG + 22 }
          : null;
      };
      startCoach(this, {
        id: 'reconstruct',
        offset: 70,
        skipAt: { x: 290, y: 130 },
        steps: [
          {
            text: { touch: 'Tap the clear ones', keys: 'Click the clear ones, or TAB then ENTER' },
            target: first,
            done: () => this.state.captured >= 2,
          },
        ],
        onEnd: () => (this.held = false),
      });
    }
  }

  private pause(): void {
    this.scene.pause();
    this.scene.launch('Pause', {
      returnTo: 'Reconstruct',
      returnData: this.campaignIndex === undefined ? {} : { campaignIndex: this.campaignIndex },
    });
  }

  private cycle(): void {
    const live = this.state.particles.filter((p) => p.alive);
    if (live.length === 0) return;
    const i = live.findIndex((p) => p.id === this.selected);
    this.selected = live[(i + 1) % live.length]!.id;
    announce('Selected a particle.');
  }

  override update(_time: number, deltaMs: number): void {
    if (this.ended) return;
    const dt = deltaMs / 1000;
    if (this.held) this.state.time = Math.min(this.state.time, 0.5);
    const events = stepOneDrop(this.state, dt);
    const sel = this.state.particles.find((p) => p.id === this.selected && p.alive);
    this.selectRing.setVisible(!!sel);
    if (sel)
      this.selectRing
        .setPosition(this.center.x + sel.x * ZOOM, this.center.y + sel.y * ZOOM)
        .setSize(sel.radius * BIG * 2.8, sel.radius * BIG * 2.8);
    this.syncSprites();
    this.handleEvents(events);
    this.refreshHud();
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
      s.frame.setPosition(x, y);
      s.art.setPosition(x, y);
      s.mark.setPosition(x + p.radius * BIG * 0.95, y - p.radius * BIG * 0.95);
      s.markLabel.setPosition(s.mark.x, s.mark.y);
    }
    for (const [id, s] of this.sprites) {
      if (!live.has(id)) {
        s.frame.destroy();
        s.art.destroy();
        s.mark.destroy();
        s.markLabel.destroy();
        this.sprites.delete(id);
      }
    }
  }

  private makeSprite(p: Particle): Sprite {
    const isTarget = p.typeId === this.state.config.objective.targetTypeId;
    const fill = isTarget ? PALETTE.glacier : p.kind === 'unknown' ? PALETTE.amber : PALETTE.marine;
    const frame = this.add.rectangle(
      this.center.x + p.x * ZOOM,
      this.center.y + p.y * ZOOM,
      p.radius * BIG * 2.4,
      p.radius * BIG * 2.4,
      fill,
      p.kind === 'unknown' ? 0.3 : 0.7,
    );
    frame.setStrokeStyle(2, isTarget ? PALETTE.mint : PALETTE.coral, 0.8);
    const art = this.add
      .image(frame.x, frame.y, organismTextureKey(p.typeId))
      .setDisplaySize(p.radius * BIG * 2.1, p.radius * BIG * 2.1)
      .setTint(isTarget ? PALETTE.ice : PALETTE.glacier)
      .setAlpha(p.kind === 'unknown' ? 0.4 : 0.9);
    frame.setInteractive({ useHandCursor: true });
    frame.on('pointerup', () => this.pick(p.id));

    const mark = this.add
      .circle(
        frame.x + p.radius * BIG * 0.95,
        frame.y - p.radius * BIG * 0.95,
        16,
        PALETTE.ink,
        0.92,
      )
      .setStrokeStyle(2, PALETTE.amber, 1);
    mark.setInteractive({ useHandCursor: true });
    mark.on('pointerup', () => this.flag(p.id));
    const markLabel = this.add
      .text(mark.x, mark.y, '?', {
        ...TEXT_STYLES.small,
        color: PALETTE.textAmber,
        fontSize: '22px',
      })
      .setOrigin(0.5);

    return { frame, art, mark, markLabel };
  }

  private hit = { x: 0, y: 0 };

  private aim(id: number): void {
    const p = this.state.particles.find((x) => x.id === id);
    if (p) this.hit = { x: this.center.x + p.x * ZOOM, y: this.center.y + p.y * ZOOM };
  }

  private pick(id: number): void {
    if (this.ended) return;
    sound.unlock();
    this.aim(id);
    this.handleEvents(capture(this.state, id));
  }

  private flag(id: number): void {
    if (this.ended) return;
    sound.unlock();
    this.handleEvents(markUnknown(this.state, id));
  }

  private handleEvents(events: OneDropEvent[]): void {
    for (const e of events) {
      if (e.type === 'captured') {
        sound.play('capture');
        ring(this, this.hit.x, this.hit.y, PALETTE.mint, 64);
        burst(this, this.hit.x, this.hit.y, PALETTE.mint, 14);
        if (e.typeId in JOURNAL_ENTRIES) discover(e.typeId, 2);
      } else if (e.type === 'wrong') sound.play('miss');
      else if (e.type === 'documentedUnknown') sound.play('discover');
      else if (e.type === 'won' || e.type === 'lost') this.finish(e.type === 'won');
    }
  }

  private refreshHud(): void {
    this.hud.score.setText(`${this.state.score}`);
    const remaining = Math.max(0, this.state.config.durationSeconds - this.state.time);
    this.hud.time.setText(`${remaining.toFixed(0)}s`);
    const frac = this.state.captured / this.state.config.objective.count;
    this.progressBar.width = Math.max(1, (this.progressTrack.width - 4) * Math.min(1, frac));
  }

  private finish(won: boolean): void {
    if (this.ended) return;
    this.ended = true;
    sound.stopSong();
    sound.play(won ? 'win' : 'lose');
    recordBest(this.state.config.id, this.state.score, won ? 3 : 0);
    announce(won ? 'Enough clear projections collected.' : 'Time ran out.');
    this.time.delayedCall(400, () =>
      this.scene.start(won ? 'ReconstructReveal' : 'OneDropResults', {
        scaleId: 'molecular',
        won,
        score: this.state.score,
        captured: this.state.captured,
        objective: this.state.config.objective.count,
        accuracy: accuracy(this.state),
        unknownsDocumented: this.state.unknownsDocumented,
        bestCombo: this.state.bestCombo,
        stars: won ? 3 : 0,
        campaignIndex: this.campaignIndex,
      }),
    );
  }
}
