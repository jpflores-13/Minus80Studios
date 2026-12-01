import Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';
import { Button } from '../ui/Button';
import { vignette } from '../ui/fx';
import { TEXT_STYLES } from '../ui/text';
import { touchInput, type LevelScene } from './LevelScene';

// The moisture bar, the clock, the TAIL button and a short banner, at screen resolution.
export class HudScene extends Phaser.Scene {
  private level!: LevelScene;
  private g!: Phaser.GameObjects.Graphics;
  private clock!: Phaser.GameObjects.Text;
  private message!: Phaser.GameObjects.Text;
  private drop!: Phaser.GameObjects.Image;
  private dry!: Phaser.GameObjects.Image;
  private tail: Button | null = null;
  private shown = 0;

  constructor() {
    super('Hud');
  }

  create(data: { level: LevelScene }): void {
    this.level = data.level;
    const { width, height } = this.scale;
    vignette(this, 0x06100c, 0.75, 0);
    // Warm, dusty edges as Moss dries out (the bar says the same thing).
    this.dry = vignette(this, 0xb5652c, 0, 1);
    this.shown = this.level.state.moisture;
    this.g = this.add.graphics().setDepth(40);
    this.drop = this.add.image(42, 42, 'drop').setScale(1.7).setDepth(42);
    this.clock = this.add
      .text(width - 84, 42, '', { ...TEXT_STYLES.hud, fontSize: '32px' })
      .setOrigin(0.5)
      .setDepth(42);
    this.message = this.add
      .text(width / 2, 128, '', { ...TEXT_STYLES.title, fontSize: '38px' })
      .setOrigin(0.5)
      .setStroke('#14201a', 9)
      .setDepth(44)
      .setAlpha(0);

    // the tail raise is only worth showing on levels that have predators
    this.tail = null;
    if (this.level.state.land.dens.length > 0) {
      this.tail = new Button(this, width - 130, height - 160, 200, 110, 'TAIL', () => {
        touchInput.defend = true;
      });
      this.tail.label.setFontSize(30);
    }
    const pause = new Button(this, width - 66, height - 52, 92, 72, '❚❚', () => this.level.pause());
    pause.bg.setDepth(60);
    pause.label.setDepth(61);
    if (!this.level.teaching) this.showBanner();
    const banner = () => this.showBanner();
    const toast = (text: string) => this.showMessage(text, 1400);
    this.level.events.on('banner', banner);
    this.level.events.on('toast', toast);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.level.events.off('banner', banner);
      this.level.events.off('toast', toast);
      Object.assign(touchInput, { dx: 0, dy: 0, defend: false, stick: null });
    });
  }

  private showMessage(text: string, ms: number): void {
    this.tweens.killTweensOf(this.message);
    this.message.setText(text).setAlpha(1);
    this.tweens.add({ targets: this.message, alpha: 0, delay: ms, duration: 400 });
  }

  /** The level's name and one line. Play carries on underneath; it fades by itself. */
  private showBanner(): void {
    const { width, height } = this.scale;
    const level = this.level.state.level;
    const items = [
      this.add
        .text(width / 2, height * 0.24, level.name.toUpperCase(), {
          ...TEXT_STYLES.display,
          fontSize: '54px',
        })
        .setOrigin(0.5)
        .setStroke('#14201a', 10)
        .setDepth(44),
      this.add
        .text(width / 2, height * 0.24 + 52, level.tagline, {
          ...TEXT_STYLES.hud,
          fontSize: '24px',
        })
        .setOrigin(0.5)
        .setStroke('#14201a', 7)
        .setDepth(44),
    ];
    this.tweens.add({
      targets: items,
      alpha: 0,
      delay: 2400,
      duration: 500,
      onComplete: () => items.forEach((o) => o.destroy()),
    });
  }

  override update(time: number): void {
    const s = this.level.state;
    const { width } = this.scale;
    const g = this.g;
    g.clear();
    this.shown += (s.moisture - this.shown) * 0.2;
    const frac = Phaser.Math.Clamp(this.shown / 100, 0, 1);
    const low = frac < 0.3;
    g.fillStyle(PALETTE.ink, 0.75).fillRoundedRect(12, 10, 340, 64, 20);
    g.fillStyle(PALETTE.ink, 0.75).fillRoundedRect(width - 156, 10, 144, 64, 20);
    g.fillStyle(0x24362e, 1).fillRoundedRect(72, 26, 264, 32, 12);
    if (frac > 0.03) {
      const w = Math.max(24, 264 * frac);
      g.fillStyle(low ? 0xe0803c : 0x4aa6c0, 1).fillRoundedRect(72, 26, w, 32, 12);
      g.fillStyle(0xffffff, 0.3).fillRoundedRect(78, 30, Math.max(8, w - 12), 8, 4);
    }
    g.lineStyle(low ? 5 : 2, low ? 0xffc08a : PALETTE.gold, low ? 1 : 0.7);
    g.strokeRoundedRect(72, 26, 264, 32, 12);
    const still = this.level.reducedMotion;
    const beat = low && !still ? 1 + Math.sin(time / 110) * 0.1 : 1;
    this.drop.setScale(1.7 * beat);
    this.dry.setAlpha(Math.max(0, 0.4 - frac) * 1.9);

    const left = Math.max(0, Math.ceil(s.level.timeLimit - s.time));
    this.clock.setText(this.level.teaching ? '∞' : `${left}s`);
    this.clock.setColor(left <= 10 ? '#ffb27a' : PALETTE.text);

    if (this.tail) {
      const cd = s.defence.cooldown;
      this.tail.setText(cd > 0 ? `${Math.ceil(cd)}` : 'TAIL').setEnabled(cd <= 0);
    }
    const stick = touchInput.stick;
    if (stick && this.sys.game.device.input.touch) {
      g.fillStyle(PALETTE.cream, 0.12).fillCircle(stick.x, stick.y, 66);
      g.lineStyle(3, PALETTE.cream, 0.45).strokeCircle(stick.x, stick.y, 66);
      g.fillStyle(PALETTE.gold, 0.75);
      g.fillCircle(stick.x + touchInput.dx * 44, stick.y + touchInput.dy * 44, 28);
    }
  }
}
