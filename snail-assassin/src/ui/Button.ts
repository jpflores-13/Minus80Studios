import Phaser from 'phaser';
import { sound } from '../audio/Sound';
import { TEXT_STYLES } from './text';

/** Large, touch-friendly button (rectangle + label), dark-theme. */
export class Button {
  readonly bg: Phaser.GameObjects.Rectangle;
  readonly label: Phaser.GameObjects.Text;
  readonly press: () => void;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    onClick: () => void,
    accent = 0x5fd3c6,
  ) {
    this.bg = scene.add
      .rectangle(x, y, w, h, 0x06192b, 0.85)
      .setStrokeStyle(3, accent)
      .setRounded(Math.min(16, h / 2.6))
      .setDepth(200)
      .setInteractive({ useHandCursor: true });
    this.label = scene.add
      .text(x, y, text, {
        ...TEXT_STYLES.small,
        fontSize: '20px',
        fontStyle: 'bold',
        align: 'center',
        wordWrap: { width: w - 16 },
      })
      .setOrigin(0.5)
      .setDepth(201);
    this.bg.on('pointerover', () => this.bg.setFillStyle(accent, 0.25));
    this.bg.on('pointerout', () => this.bg.setFillStyle(0x06192b, 0.85));
    this.press = () => {
      sound.unlock();
      sound.play('select');
      onClick();
    };
    this.bg.on('pointerup', this.press);
  }

  setVisible(v: boolean): this {
    this.bg.setVisible(v);
    this.label.setVisible(v);
    return this;
  }

  destroy(): void {
    this.bg.destroy();
    this.label.destroy();
  }
}
