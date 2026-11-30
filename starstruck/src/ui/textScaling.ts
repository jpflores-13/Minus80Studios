import Phaser from 'phaser';
import { minFontPx } from './mobile';

// Every text object the game creates goes through this, so one switch (Large Text) makes all of it
// bigger, and phones never get text too small to read.
type TextFactory = (
  x: number,
  y: number,
  text: string | string[],
  style?: Phaser.Types.GameObjects.Text.TextStyle,
) => Phaser.GameObjects.Text;

export function installTextScaling(getScale: () => number): void {
  const proto = Phaser.GameObjects.GameObjectFactory.prototype as unknown as { text: TextFactory };
  const original = proto.text;
  proto.text = function (this: unknown, x, y, text, style) {
    const size = style?.fontSize ?? '16px';
    const px = typeof size === 'number' ? size : parseFloat(size);
    const wanted = Math.max(minFontPx(), Math.round(px * getScale()));
    if (wanted === px) return original.call(this, x, y, text, style);
    return original.call(this, x, y, text, { ...style, fontSize: `${wanted}px` });
  };
}
