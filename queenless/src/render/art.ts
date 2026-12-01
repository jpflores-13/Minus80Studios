import Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';
import { CHARACTER_ORDER, CHARACTERS, type CharacterId } from '../content/characters';
import { sharpTexture } from '../ui/hires';

// Code-drawn placeholder art, drawn at 8x. Load an image under the same key to replace any of it.
// See docs/ART_DIRECTION.md for what a professional pass should replace these with.

/** A round, fuzzy bumble bee from above, facing up. `fur` is the worker's own colour. */
function drawBee(g: Phaser.GameObjects.Graphics, wingsUp: boolean, fur: number): void {
  const c = Phaser.Display.Color.IntegerToColor(fur);
  const pale = c.clone().lighten(22).color;
  const dark = c.clone().darken(28).color;
  const flap = wingsUp ? 2.2 : 0;
  // legs
  g.lineStyle(1.2, 0x1c130c, 1);
  for (const y of [12, 16, 20]) g.lineBetween(11, y, 7.5, y + 2).lineBetween(25, y, 28.5, y + 2);
  // abdomen with a fuzzy edge
  g.fillStyle(0x1f160f, 1);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    g.fillCircle(18 + Math.cos(a) * 7.8, 23 + Math.sin(a) * 8.2, 1.3);
  }
  g.fillEllipse(18, 23, 16.5, 17.5);
  g.fillStyle(fur, 1).fillEllipse(18, 18.6, 15, 5.5);
  g.fillStyle(0x1f160f, 1).fillEllipse(18, 21.6, 16, 3.4);
  g.fillStyle(dark, 1).fillEllipse(18, 26.4, 13, 2.8);
  g.fillStyle(0x3a2b1f, 1).fillEllipse(18, 30, 7, 2.4);
  // thorax
  g.fillStyle(dark, 1);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    g.fillCircle(18 + Math.cos(a) * 7, 12.5 + Math.sin(a) * 6.2, 1.4);
  }
  g.fillStyle(fur, 1).fillEllipse(18, 12.5, 14, 12.5);
  g.fillStyle(pale, 1).fillEllipse(17, 11, 9, 7);
  g.fillStyle(0x2a1d12, 1).fillCircle(18, 12.8, 2.2);
  // head, eyes, antennae
  g.fillStyle(0x241a10, 1).fillEllipse(18, 6, 9, 6.6);
  g.fillStyle(pale, 0.9).fillEllipse(18, 7.6, 5, 2.4);
  g.fillStyle(0x0b0704, 1).fillEllipse(14.4, 5.4, 2.4, 3.6).fillEllipse(21.6, 5.4, 2.4, 3.6);
  g.fillStyle(0xffffff, 0.9).fillCircle(14.1, 4.7, 0.6).fillCircle(21.3, 4.7, 0.6);
  g.lineStyle(1.1, 0x1c130c, 1);
  g.lineBetween(16.4, 3.4, 14.6, 0.8).lineBetween(14.6, 0.8, 12.6, 0.8);
  g.lineBetween(19.6, 3.4, 21.4, 0.8).lineBetween(21.4, 0.8, 23.4, 0.8);
  // wings on top, with veins
  for (const side of [-1, 1]) {
    const wx = 18 + side * (10.5 - flap * 0.5);
    g.fillStyle(0xeaf4ff, 0.72).fillEllipse(wx, 15 + flap, 13, 6.4);
    g.fillStyle(0xd8e8fa, 0.6).fillEllipse(wx - side * 1.5, 19.5 + flap, 9, 4.6);
    g.lineStyle(0.5, 0x6f7f90, 0.7);
    g.lineBetween(18 + side * 5, 14 + flap, wx + side * 5, 14.4 + flap);
    g.lineBetween(18 + side * 5, 14.5 + flap, wx + side * 4, 16.6 + flap);
  }
}

/** A flower from above: leaves, two layers of petals and a nectar-bright centre. */
function drawFlower(g: Phaser.GameObjects.Graphics, color: number): void {
  const c = Phaser.Display.Color.IntegerToColor(color);
  const pale = c.clone().lighten(18).color;
  const dark = c.clone().darken(22).color;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.5;
    g.fillStyle(i % 2 ? 0x4f7f3c : 0x3b6b35, 1);
    g.fillEllipse(20 + Math.cos(a) * 13, 20 + Math.sin(a) * 13, 9, 9);
  }
  const petals = (n: number, d: number, r: number, col: number, off: number) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + off;
      g.fillStyle(dark, 0.6).fillCircle(20 + Math.cos(a) * d, 20.8 + Math.sin(a) * d, r);
      g.fillStyle(col, 1).fillCircle(20 + Math.cos(a) * d, 20 + Math.sin(a) * d, r);
      g.fillStyle(0xffffff, 0.25).fillCircle(
        20 + Math.cos(a) * d * 1.15,
        19 + Math.sin(a) * d,
        r / 2,
      );
    }
  };
  petals(7, 9.5, 5.4, color, 0);
  petals(6, 5.8, 4.2, pale, 0.4);
  g.fillStyle(PALETTE.amber, 1).fillCircle(20, 20, 4.8);
  g.fillStyle(PALETTE.honeyLight, 1).fillCircle(19.4, 19.4, 3.4);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.fillStyle(0xfff3c4, 1).fillCircle(20 + Math.cos(a) * 4.2, 20 + Math.sin(a) * 4.2, 0.8);
  }
}

/** A wax brood cell with a larva curled up inside. */
function drawBroodCell(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(0x9a6a34, 1).fillEllipse(18, 19, 32, 30);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    g.fillStyle(i % 2 ? 0xb98445 : 0xa8753b, 1);
    g.fillCircle(18 + Math.cos(a) * 12.4, 19 + Math.sin(a) * 11.4, 4.2);
  }
  g.fillStyle(0x4a2d16, 1).fillEllipse(18, 19, 20, 18);
  const larva: [number, number, number][] = [];
  for (let i = 0; i < 9; i++) {
    const a = -0.6 + (i / 8) * 4.4;
    larva.push([18 + Math.cos(a) * 5.2, 19 + Math.sin(a) * 4.8, 3.6 - Math.abs(i - 3) * 0.18]);
  }
  g.fillStyle(0xd9b48a, 1);
  for (const [x, y, r] of larva) g.fillCircle(x, y + 0.6, r);
  g.fillStyle(PALETTE.cream, 1);
  for (const [x, y, r] of larva) g.fillCircle(x, y, r - 0.5);
  g.lineStyle(0.6, 0xc9a274, 0.8);
  for (const [x, y, r] of larva) g.strokeCircle(x, y, r - 0.7);
  const [hx, hy] = larva[0]!;
  g.fillStyle(0xb5772f, 1).fillCircle(hx, hy, 1.7);
}

/** Nest litter: twigs, a husk, a dry leaf and fluff. */
function drawDebris(g: Phaser.GameObjects.Graphics): void {
  g.lineStyle(3, 0x5b3d22, 1).lineBetween(5, 25, 24, 11).lineBetween(12, 8, 29, 22);
  g.lineStyle(1.2, 0x8a6338, 1).lineBetween(6, 24, 23, 11.4).lineBetween(13, 8.6, 28, 21);
  g.lineStyle(2, 0x5b3d22, 1).lineBetween(17, 16, 19, 8);
  g.fillStyle(0x9c5d2b, 1).fillEllipse(11, 14, 11, 6);
  g.lineStyle(0.8, 0x5f3517, 1).lineBetween(6, 14, 16, 14);
  g.fillStyle(0x77706a, 1).fillEllipse(22, 25, 10, 7);
  g.fillStyle(0x9b948c, 1).fillEllipse(21, 24, 6, 3.6);
  g.fillStyle(0x3a2d20, 1).fillEllipse(14, 26, 6, 4);
  g.fillStyle(0xc9b79a, 0.9).fillCircle(26, 12, 2.6).fillCircle(28, 13.5, 1.8);
}

/** The honeypot: three wax pots brimming with honey. */
function drawStorage(g: Phaser.GameObjects.Graphics): void {
  const pot = (x: number, y: number, r: number) => {
    g.fillStyle(0x7d4d1c, 1).fillCircle(x, y + 1.4, r);
    g.fillStyle(0xb9772b, 1).fillCircle(x, y, r);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.fillStyle(i % 2 ? 0xcf8f3d : 0xa9681f, 1);
      g.fillCircle(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86, r * 0.2);
    }
    g.fillStyle(0x8f4f10, 1).fillCircle(x, y, r * 0.72);
    g.fillStyle(0xf0a92c, 1).fillCircle(x, y + r * 0.06, r * 0.64);
    g.fillStyle(0xffd667, 1).fillEllipse(x, y - r * 0.12, r * 0.9, r * 0.62);
    g.fillStyle(0xfff6cf, 0.95).fillEllipse(x - r * 0.24, y - r * 0.26, r * 0.34, r * 0.18);
  };
  pot(16, 16, 11);
  pot(35, 19, 10);
  pot(23, 35, 12);
}

/** The texture key of a worker's fur colour. */
export function beeKey(id: CharacterId | undefined, frame: number): string {
  return id ? `bee-${id}-${frame}` : `bee-${frame}`;
}

export const FLOWERS = ['flower-rose', 'flower-sky', 'flower-violet'];

export function makeArt(scene: Phaser.Scene): void {
  for (const frame of [0, 1]) {
    sharpTexture(scene, beeKey(undefined, frame), 36, 34, (g) => drawBee(g, frame === 1, 0xd8b26a));
    for (const id of CHARACTER_ORDER)
      sharpTexture(scene, beeKey(id, frame), 36, 34, (g) =>
        drawBee(g, frame === 1, CHARACTERS[id].accent),
      );
  }
  sharpTexture(scene, 'flower-rose', 40, 40, (g) => drawFlower(g, 0xe2688a));
  sharpTexture(scene, 'flower-sky', 40, 40, (g) => drawFlower(g, 0x6fa8e0));
  sharpTexture(scene, 'flower-violet', 40, 40, (g) => drawFlower(g, 0xa77be0));
  sharpTexture(scene, 'brood-cell', 36, 38, drawBroodCell);
  sharpTexture(scene, 'debris', 34, 34, drawDebris);
  sharpTexture(scene, 'storage', 48, 50, drawStorage);
}
