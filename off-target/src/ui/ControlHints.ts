import Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';

export type PowerLabel = 'STOP' | 'FREEZE' | 'SWAP' | 'POWER';

interface Chip {
  key: Phaser.GameObjects.Text;
  word: Phaser.GameObjects.Text;
  keys: string;
  pad: string;
  width: number;
}

/** The controls, always on screen for keyboard and gamepad players (phones have labelled buttons). */
export class ControlHints {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly chips: Chip[];
  private visible = true;

  constructor(private readonly scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(70);
    const chip = (keys: string, pad: string, word: string, width: number): Chip => ({
      keys,
      pad,
      width,
      key: scene.add
        .text(0, 0, keys, {
          fontFamily: 'monospace',
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#14102c',
        })
        .setOrigin(0.5)
        .setDepth(72),
      word: scene.add
        .text(0, 0, word, {
          fontFamily: 'monospace',
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#f4f0ff',
        })
        .setOrigin(0, 0.5)
        .setDepth(72),
    });
    this.chips = [
      chip('← →', 'STICK', 'RUN', 74),
      chip('SPACE', 'A', 'JUMP', 92),
      chip('↑ ↓', 'STICK', 'CLIMB', 74),
      chip('E', 'X', 'POWER', 48),
      chip('ESC', 'START', 'PAUSE', 70),
    ];
    // a touch device shows its own buttons until someone actually uses a keyboard
    if (scene.sys.game.device.input.touch && window.matchMedia?.('(pointer: coarse)').matches) {
      this.visible = false;
      scene.input.keyboard?.on('keydown', () => (this.visible = true));
    }
  }

  /** `hot`: the power would do something right now, so its key glows. */
  draw(power: PowerLabel, hot: boolean, time: number, still: boolean): void {
    const g = this.g.clear();
    const pad = !!this.scene.input.gamepad?.pad1;
    const { width, height } = this.scene.scale;
    const y = height - 34;
    this.chips[3]!.word.setText(power);
    const gap = 26;
    const widths = this.chips.map((c) => c.width + 10 + c.word.width);
    let x = (width - widths.reduce((a, b) => a + b, 0) - gap * (this.chips.length - 1)) / 2;
    const total = width - x * 2;
    if (this.visible)
      g.fillStyle(PALETTE.ink, 0.78).fillRoundedRect(x - 18, y - 26, total + 36, 52, 18);
    this.chips.forEach((c, i) => {
      c.key.setVisible(this.visible).setText(pad ? c.pad : c.keys);
      c.word.setVisible(this.visible);
      if (!this.visible) return;
      const lit = i === 3 && hot;
      const beat = lit && !still ? Math.sin(time / 110) * 3 : 0;
      g.fillStyle(0x0d0a1f, 1).fillRoundedRect(x, y - 15, c.width, 34, 8);
      g.fillStyle(lit ? PALETTE.mint : 0xf4f0ff, 1);
      g.fillRoundedRect(x - beat, y - 18 - beat, c.width + beat * 2, 32 + beat * 2, 8);
      if (lit)
        g.lineStyle(4, PALETTE.gold, 1).strokeRoundedRect(x - 4, y - 22, c.width + 8, 40, 10);
      c.key.setPosition(x + c.width / 2, y - 2);
      c.word.setPosition(x + c.width + 10, y - 1).setColor(lit ? PALETTE.textMint : '#f4f0ff');
      x += widths[i]! + gap;
    });
  }
}
