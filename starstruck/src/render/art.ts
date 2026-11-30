import Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';
import { hiresTexture } from '../ui/hires';

// Code-drawn placeholder art. Load an image under the same key to replace any of it.

function tex(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (g: Phaser.GameObjects.Graphics) => void,
): void {
  if (scene.textures.exists(key)) return;
  const g = scene.add.graphics();
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

/** Diggy from above, facing right: a velvety body, huge digging hands, a tiny gold bolt. */
function drawMole(g: Phaser.GameObjects.Graphics, step: number, accent: number): void {
  // tail
  g.fillStyle(0x3a3a40, 1).fillEllipse(3, 16, 8, 4);
  // body
  g.fillStyle(0x2c2c33, 1).fillEllipse(17, 16, 26, 20);
  g.fillStyle(0x3d3d46, 1).fillEllipse(15, 13, 16, 9);
  // big pink digging hands, swinging as it walks
  const s = step ? 2 : -2;
  g.fillStyle(PALETTE.rose, 1)
    .fillEllipse(24 + s, 5, 9, 6)
    .fillEllipse(24 - s, 27, 9, 6);
  g.fillStyle(0xf6d0d4, 1);
  for (let i = 0; i < 3; i++) {
    g.fillRect(27 + s, 3 + i * 2, 2, 1);
    g.fillRect(27 - s, 25 + i * 2, 2, 1);
  }
  // head
  g.fillStyle(0x2c2c33, 1).fillEllipse(29, 16, 12, 12);
  // tiny eyes (moles see very little)
  g.fillStyle(0x0c0f13, 1).fillRect(29, 12, 1, 1).fillRect(29, 19, 1, 1);
  // the star: a fringe of fleshy appendages around the nose, this species' signature feature
  const noseX = 35;
  const noseY = 16;
  g.fillStyle(PALETTE.rose, 1);
  for (let i = 0; i < 11; i++) {
    const a = ((-150 + i * 30) * Math.PI) / 180;
    const len = i % 2 ? 3.6 : 5;
    g.fillTriangle(
      noseX,
      noseY - 0.8,
      noseX,
      noseY + 0.8,
      noseX + Math.cos(a) * len,
      noseY + Math.sin(a) * len,
    );
  }
  g.fillStyle(0x1a1a20, 1).fillCircle(noseX, noseY, 2);
  // the lightning-bolt accessory on its back
  g.fillStyle(accent, 1);
  g.fillPoints(
    [
      new Phaser.Math.Vector2(12, 10),
      new Phaser.Math.Vector2(16, 10),
      new Phaser.Math.Vector2(14, 15),
      new Phaser.Math.Vector2(18, 15),
      new Phaser.Math.Vector2(11, 22),
      new Phaser.Math.Vector2(13, 16),
      new Phaser.Math.Vector2(9, 16),
    ],
    true,
  );
}

/** One 32-px ground tile painted at 4x: soft mottling, grains, pebbles and root hairs. */
function groundTile(
  scene: Phaser.Scene,
  key: string,
  seed: number,
  [base, dark, light, deep]: [string, string, string, string],
  grains: number,
  rocky = false,
): void {
  if (scene.textures.exists(key)) return;
  const n = 128;
  const t = scene.textures.createCanvas(key, n, n)!;
  const c = t.context;
  let s = seed * 7919 + 17;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  c.fillStyle = base;
  c.fillRect(0, 0, n, n);
  for (let i = 0; i < 7; i++) {
    const x = r() * n;
    const y = r() * n;
    const rad = 14 + r() * 26;
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, r() < 0.5 ? dark : light);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = 0.35;
    c.fillStyle = g;
    c.fillRect(0, 0, n, n);
  }
  c.globalAlpha = 1;
  for (let i = 0; i < grains; i++) {
    const x = 4 + r() * 120;
    const y = 4 + r() * 120;
    const rad = 1 + r() * r() * 7;
    c.fillStyle = deep;
    c.beginPath();
    c.ellipse(x + 1.5, y + 2, rad, rad * 0.8, 0, 0, 7);
    c.fill();
    c.fillStyle = r() < 0.5 ? light : dark;
    c.beginPath();
    c.ellipse(x, y, rad, rad * 0.8, r() * 3, 0, 7);
    c.fill();
  }
  if (rocky)
    for (let i = 0; i < 3; i++) {
      const x = 24 + r() * 80;
      const y = 24 + r() * 80;
      const rad = 18 + r() * 24;
      const g = c.createLinearGradient(x, y - rad, x, y + rad);
      g.addColorStop(0, '#8a909c');
      g.addColorStop(1, '#2a2d33');
      c.fillStyle = g;
      c.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const d = rad * (0.75 + r() * 0.3);
        c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85);
      }
      c.fill();
    }
  t.refresh();
  t.setFilter(Phaser.Textures.FilterMode.LINEAR);
}

export function makeArt(scene: Phaser.Scene): void {
  // 44 wide, not 36: the star's rays point straight out from x=35 and need the extra margin,
  // or they get clipped off by the texture bounds and the nose disappears entirely
  for (let step = 0; step < 2; step++)
    hiresTexture(scene, `mole-${step}`, 44, 32, (g) => drawMole(g, step, PALETTE.amber), {
      outline: '#120d10',
    });

  // ground tiles, painted at 4x
  for (let v = 0; v < 4; v++) {
    groundTile(scene, `tile-soil-${v}`, v, ['#6d4d38', '#4d3527', '#8a6548', '#34241b'], 40);
    groundTile(scene, `tile-tunnel-${v}`, v + 10, ['#2c211c', '#211813', '#3c2d25', '#15100d'], 22);
    groundTile(scene, `tile-dug-${v}`, v + 20, ['#3a2a20', '#291d16', '#59402f', '#1a120e'], 46);
    groundTile(
      scene,
      `tile-rock-${v}`,
      v + 30,
      ['#4b4f58', '#33363d', '#6c727d', '#23252a'],
      14,
      true,
    );
    groundTile(scene, `tile-water-${v}`, v + 40, ['#1d5568', '#174555', '#3f93a8', '#0f3340'], 8);
  }

  if (!scene.textures.exists('tile-edge')) {
    const t = scene.textures.createCanvas('tile-edge', 64, 64)!;
    const g = t.context.createLinearGradient(0, 0, 0, 30);
    g.addColorStop(0, 'rgba(0,0,0,0.75)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    t.context.fillStyle = g;
    t.context.fillRect(0, 0, 64, 30);
    t.context.fillStyle = 'rgba(190,140,96,0.45)';
    for (let x = 0; x < 64; x += 5) t.context.fillRect(x, 0, 4, 2 + ((x * 7) % 4));
    t.refresh();
    t.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }

  // the dark: transparent around Diggy, deepening outward
  if (!scene.textures.exists('vignette')) {
    const size = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // drawn at 2x scale in play: clear for ~40px around Diggy, mostly dark by ~140px
      const grad = ctx.createRadialGradient(size / 2, size / 2, 14, size / 2, size / 2, size / 2);
      grad.addColorStop(0, 'rgba(23,28,34,0)');
      grad.addColorStop(0.06, 'rgba(18,14,22,0.16)');
      grad.addColorStop(0.17, 'rgba(16,12,24,0.7)');
      grad.addColorStop(1, 'rgba(10,8,20,0.93)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      scene.textures.addCanvas('vignette', canvas);
    }
  }

  tex(scene, 'particle', 3, 3, (g) => {
    g.fillStyle(PALETTE.sand, 0.7).fillRect(0, 0, 3, 3);
  });
}
