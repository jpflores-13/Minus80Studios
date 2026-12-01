import Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';
import { gradient, light, lightShafts, motes, vignette } from '../ui/fx';
import { createRng } from '../utils/rng';

// The painted forest behind every menu: dusk sky, ridges, mist, layered firs and a stream.

type C = CanvasRenderingContext2D;

function fir(c: C, x: number, y: number, h: number, color: string): void {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y - h);
  for (let i = 1; i <= 8; i++) {
    const w = (h * 0.2 * i) / 8;
    const ty = y - h + (h * i) / 8;
    c.lineTo(x + w, ty);
    c.lineTo(x + w * 0.55, ty - h * 0.02);
  }
  for (let i = 8; i >= 1; i--) {
    const w = (h * 0.2 * i) / 8;
    const ty = y - h + (h * i) / 8;
    c.lineTo(x - w * 0.55, ty - h * 0.02);
    c.lineTo(x - w, ty);
  }
  c.closePath();
  c.fill();
}

/** A soft layered glow: a cheap stand-in for a radial gradient using Graphics alone. */
export function halo(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  r: number,
  color: number,
): void {
  for (let i = 8; i > 0; i--) g.fillStyle(color, 0.03 * (9 - i)).fillCircle(x, y, (r * i) / 8);
}

/** Paints the forest into the given scene at depth -20..-9, behind everything else. */
export function drawBackdrop(scene: Phaser.Scene): void {
  const { width, height } = scene.scale;
  gradient(scene, 'dusk', [
    [0, 0x16283c],
    [0.35, 0x3e5a62],
    [0.58, 0xd9a76c],
    [0.7, 0x54684e],
    [1, 0x0c1812],
  ]).setDepth(-20);
  const key = `forest-${width}`;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, width, height)!;
    const c = tex.context;
    const rng = createRng(11);
    const ridge = (y: number, amp: number, f: number, color: string) => {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, height);
      for (let x = 0; x <= width; x += 8)
        c.lineTo(
          x,
          y - amp * (Math.sin(x * f) * 0.5 + Math.sin(x * f * 2.7 + 1) * 0.3) - rng.next() * 2,
        );
      c.lineTo(width, height);
      c.closePath();
      c.fill();
    };
    const mist = (y: number, a: number) => {
      const g = c.createLinearGradient(0, y - 50, 0, y + 60);
      g.addColorStop(0, 'rgba(255,222,176,0)');
      g.addColorStop(0.5, `rgba(255,222,176,${a})`);
      g.addColorStop(1, 'rgba(255,222,176,0)');
      c.fillStyle = g;
      c.fillRect(0, y - 50, width, 110);
    };
    ridge(height * 0.48, 80, 0.006, '#5b6f74');
    mist(height * 0.52, 0.35);
    ridge(height * 0.55, 60, 0.009, '#3f5a58');
    mist(height * 0.6, 0.3);
    for (let x = -20; x < width + 20; x += rng.range(13, 24))
      fir(c, x, height * 0.67 + rng.range(-8, 8), rng.range(70, 130), '#2b4a42');
    mist(height * 0.68, 0.25);
    for (let x = -20; x < width + 20; x += rng.range(24, 46))
      fir(c, x, height * 0.77 + rng.range(-8, 8), rng.range(110, 210), '#193529');
    c.fillStyle = '#12271c';
    c.fillRect(0, height * 0.765, width, height);
    // The stream, winding toward the viewer.
    const water = c.createLinearGradient(0, height * 0.78, 0, height);
    water.addColorStop(0, '#e0b98a');
    water.addColorStop(0.25, '#6fa9b4');
    water.addColorStop(1, '#245a70');
    c.fillStyle = water;
    c.beginPath();
    c.moveTo(width * 0.52, height * 0.765);
    c.bezierCurveTo(width * 0.7, height * 0.84, width * 0.2, height * 0.86, width * 0.12, height);
    c.lineTo(width * 0.72, height);
    c.bezierCurveTo(
      width * 0.6,
      height * 0.88,
      width * 0.86,
      height * 0.84,
      width * 0.545,
      height * 0.765,
    );
    c.closePath();
    c.fill();
    for (let i = 0; i < 60; i++) {
      c.strokeStyle = `rgba(240,250,250,${rng.range(0.1, 0.4)})`;
      c.lineWidth = rng.range(1, 2.5);
      const y = rng.range(height * 0.82, height);
      const x = rng.range(width * 0.28, width * 0.6);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + rng.range(14, 60), y - 1);
      c.stroke();
    }
    for (let i = 0; i < 90; i++) {
      const left = i % 2 === 0;
      const x = left ? rng.range(0, width * 0.2) : rng.range(width * 0.72, width);
      const y = rng.range(height * 0.86, height + 10);
      c.strokeStyle = ['#3f7a4a', '#2d5c3a', '#5c9456'][i % 3]!;
      c.lineWidth = 2;
      for (let k = -3; k <= 3; k++) {
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + k * 7, y - 26, x + k * 13, y - 16 - (3 - Math.abs(k)) * 5);
        c.stroke();
      }
    }
    for (const [x, h] of [
      [0.02, 640],
      [0.1, 480],
      [0.92, 520],
      [0.99, 700],
    ] as const)
      fir(c, width * x, height * 0.99, h, '#0b1a13');
    tex.refresh();
  }
  scene.add.image(0, 0, key).setOrigin(0).setDepth(-19);
  light(scene, width * 0.5, height * 0.56, 0xffc27a, 380, 0.45).setDepth(-18);
  lightShafts(scene, 0xffe2a8, 4, 0.1, height, -17);
  motes(scene, { color: [PALETTE.gold, 0xfff0b8], count: 44, depth: -16, scale: [0.15, 0.45] });
  vignette(scene, 0x050c09, 0.8, -15);
}
