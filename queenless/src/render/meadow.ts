import Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';
import { gradient, light, motes, vignette } from '../ui/fx';
import { createRng } from '../utils/rng';

/** The painted world: the same area the level camera is bounded to. */
export const WORLD = { x: -200, y: -200, w: 1400, h: 1100 };
const RES = 1.5;

type Spot = { x: number; y: number; kind: string };

/** A sunlit forest clearing from above, with a worn mossy patch under every nest site. */
export function paintMeadow(scene: Phaser.Scene, spots: Spot[], seed: number): void {
  const key = 'meadow';
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, WORLD.w * RES, WORLD.h * RES)!;
  const c = tex.context;
  const rng = createRng(seed);
  c.scale(RES, RES);
  c.translate(-WORLD.x, -WORLD.y);
  c.lineCap = 'round';
  const any = () => ({
    x: rng.range(WORLD.x, WORLD.x + WORLD.w),
    y: rng.range(WORLD.y, WORLD.y + WORLD.h),
  });
  const soft = (x: number, y: number, r: number, rgb: string, a: number) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const base = c.createRadialGradient(480, 330, 80, 480, 330, 900);
  base.addColorStop(0, '#7f9a4c');
  base.addColorStop(0.45, '#587a3d');
  base.addColorStop(1, '#24402a');
  c.fillStyle = base;
  c.fillRect(WORLD.x, WORLD.y, WORLD.w, WORLD.h);
  for (let i = 0; i < 110; i++) {
    const p = any();
    soft(p.x, p.y, rng.range(40, 150), rng.next() < 0.5 ? '196,208,104' : '28,62,38', 0.2);
  }
  // Worn earth and moss under the nest sites, so the nest reads as one place.
  for (const s of spots) {
    if (s.kind === 'flower') soft(s.x, s.y, 60, '210,226,130', 0.4);
    else {
      const r = s.kind === 'storage' ? 120 : 78;
      soft(s.x, s.y, r, '74,48,26', 0.85);
      soft(s.x, s.y, r * 0.6, '140,92,46', 0.6);
      for (let i = 0; i < 26; i++) {
        const a = rng.range(0, Math.PI * 2);
        const d = r * rng.range(0.45, 0.8);
        c.fillStyle = ['#6f8d3f', '#8aa84e', '#4f6e35'][i % 3]!;
        c.beginPath();
        c.arc(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, rng.range(3, 7), 0, Math.PI * 2);
        c.fill();
      }
    }
  }
  // Grass, clover, leaves, pebbles and mushrooms.
  const blades = ['#8fb354', '#a9c766', '#466a35', '#375a31', '#c2d27a'];
  for (let i = 0; i < 3800; i++) {
    const p = any();
    const a = -Math.PI / 2 + rng.range(-0.7, 0.7);
    const l = rng.range(5, 13);
    c.globalAlpha = 0.55;
    c.strokeStyle = blades[i % blades.length]!;
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(p.x, p.y);
    c.quadraticCurveTo(p.x, p.y - l / 2, p.x + Math.cos(a) * l, p.y + Math.sin(a) * l);
    c.stroke();
  }
  c.globalAlpha = 0.85;
  for (let i = 0; i < 150; i++) {
    const p = any();
    c.fillStyle = i % 2 ? '#5f8f45' : '#3f7040';
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + i;
      c.beginPath();
      c.ellipse(p.x + Math.cos(a) * 3.4, p.y + Math.sin(a) * 3.4, 3.6, 2.8, a, 0, Math.PI * 2);
      c.fill();
    }
  }
  for (let i = 0; i < 90; i++) {
    const p = any();
    c.save();
    c.translate(p.x, p.y);
    c.rotate(rng.range(0, 6));
    c.fillStyle = ['#b3702f', '#8f4f2a', '#c99a45'][i % 3]!;
    c.beginPath();
    c.ellipse(0, 0, rng.range(5, 10), 3.2, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(50,25,10,0.5)';
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(-9, 0);
    c.lineTo(9, 0);
    c.stroke();
    c.restore();
  }
  for (let i = 0; i < 70; i++) {
    const p = any();
    const r = rng.range(2, 6);
    c.fillStyle = 'rgba(15,25,15,0.4)';
    c.beginPath();
    c.ellipse(p.x + 1.5, p.y + 2, r, r * 0.8, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = i % 2 ? '#9c9788' : '#7d7a70';
    c.beginPath();
    c.ellipse(p.x, p.y, r, r * 0.8, 0, 0, Math.PI * 2);
    c.fill();
  }
  for (let i = 0; i < 34; i++) {
    const p = any();
    c.fillStyle = 'rgba(15,20,10,0.4)';
    c.beginPath();
    c.arc(p.x + 2, p.y + 3, 7, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = i % 2 ? '#c9583f' : '#e0b27a';
    c.beginPath();
    c.arc(p.x, p.y, 6.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,245,225,0.85)';
    for (let k = 0; k < 4; k++) {
      c.beginPath();
      c.arc(p.x + Math.cos(k * 1.7) * 3.4, p.y + Math.sin(k * 1.7) * 3.4, 1.1, 0, Math.PI * 2);
      c.fill();
    }
  }
  // Tiny daisies, then a dark ring of undergrowth at the edge of the world.
  for (let i = 0; i < 120; i++) {
    const p = any();
    c.fillStyle = 'rgba(250,246,230,0.8)';
    for (let k = 0; k < 5; k++) {
      c.beginPath();
      c.arc(p.x + Math.cos(k * 1.26) * 2.2, p.y + Math.sin(k * 1.26) * 2.2, 1.3, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#e8b84b';
    c.beginPath();
    c.arc(p.x, p.y, 1.3, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 260; i++) {
    const along = rng.next();
    const side = i % 4;
    const inset = rng.range(-10, 46);
    const x =
      side === 0
        ? WORLD.x + inset
        : side === 1
          ? WORLD.x + WORLD.w - inset
          : WORLD.x + along * WORLD.w;
    const y =
      side === 2
        ? WORLD.y + inset
        : side === 3
          ? WORLD.y + WORLD.h - inset
          : WORLD.y + along * WORLD.h;
    c.save();
    c.translate(x, y);
    c.rotate(rng.range(0, 6));
    c.fillStyle = ['#15291c', '#1d3822', '#2a4a2a'][i % 3]!;
    c.beginPath();
    c.ellipse(0, 0, rng.range(22, 48), rng.range(9, 16), 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  scene.add.image(WORLD.x, WORLD.y, key).setOrigin(0).setDisplaySize(WORLD.w, WORLD.h).setDepth(-5);
}

/** Glowing wax comb behind the title, results and menus. */
export function comb(scene: Phaser.Scene): void {
  const { width, height } = scene.scale;
  gradient(scene, 'comb', [
    [0, 0x5c3414],
    [0.5, 0x3a2312],
    [1, 0x170f0a],
  ]).setDepth(-20);
  const key = `comb-${width}`;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, width, height)!;
    const c = tex.context;
    const rng = createRng(7);
    const R = 46;
    for (let row = -1; row * R * 1.5 < height + R; row++)
      for (let col = -1; col * R * 1.74 < width + R; col++) {
        const x = col * R * 1.74 + (row % 2 ? R * 0.87 : 0);
        const y = row * R * 1.5;
        const filled = rng.next();
        c.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
          c.lineTo(x + Math.cos(a) * (R - 5), y + Math.sin(a) * (R - 5));
        }
        c.closePath();
        const g = c.createRadialGradient(x - 8, y - 12, 2, x, y, R);
        if (filled > 0.72) {
          g.addColorStop(0, 'rgba(255,214,110,0.55)');
          g.addColorStop(1, 'rgba(190,108,28,0.35)');
        } else {
          g.addColorStop(0, 'rgba(20,10,4,0.55)');
          g.addColorStop(1, 'rgba(120,72,28,0.28)');
        }
        c.fillStyle = g;
        c.fill();
        c.strokeStyle = 'rgba(232,170,80,0.28)';
        c.lineWidth = 3;
        c.stroke();
      }
    tex.refresh();
  }
  scene.add.image(0, 0, key).setOrigin(0).setDepth(-19);
  light(scene, width * 0.25, height * 0.35, PALETTE.honey, 420, 0.3).setDepth(-18);
  light(scene, width * 0.8, height * 0.75, PALETTE.amber, 380, 0.22).setDepth(-18);
  motes(scene, {
    color: [PALETTE.honey, PALETTE.honeyLight, PALETTE.cream],
    count: 46,
    depth: -17,
  });
  vignette(scene, 0x0c0704, 0.85, -16);
}
