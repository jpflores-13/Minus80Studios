import Phaser from 'phaser';
import type { Segment } from '../systems/network';
import { createRng } from '../utils/rng';

type Pt = { x: number; y: number };

const trace = (c: CanvasRenderingContext2D, pts: Pt[]) => {
  c.beginPath();
  pts.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
};

/** The painted countryside: meadows, fields, roads, the creek and the sea. */
export function paintLand(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  segments: Segment[],
  towns: Pt[],
  seed: number,
): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h)!;
  const c = tex.context;
  const rng = createRng(seed);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const grass = c.createLinearGradient(0, 0, w, h);
  grass.addColorStop(0, '#a8cf72');
  grass.addColorStop(0.5, '#7fb35a');
  grass.addColorStop(1, '#5f9950');
  c.fillStyle = grass;
  c.fillRect(0, 0, w, h);
  // Soft meadows, then a patchwork of farm fields.
  for (let i = 0; i < 60; i++) {
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    const r = rng.range(40, 130);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const col = rng.next() < 0.5 ? '214,236,140' : '52,104,58';
    g.addColorStop(0, `rgba(${col},0.24)`);
    g.addColorStop(1, `rgba(${col},0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 9; i++) {
    c.save();
    c.translate(rng.range(60, w - 160), rng.range(80, h - 30));
    c.rotate(rng.range(-0.4, 0.4));
    const fw = rng.range(70, 130);
    const fh = rng.range(44, 76);
    c.globalAlpha = 0.6;
    c.fillStyle = ['#d9c86a', '#b7d067', '#8fbf5e', '#e0b765'][i % 4]!;
    c.beginPath();
    c.roundRect(-fw / 2, -fh / 2, fw, fh, 8);
    c.fill();
    c.strokeStyle = 'rgba(90,100,40,0.4)';
    c.lineWidth = 2;
    for (let k = -fh / 2 + 7; k < fh / 2; k += 8) {
      c.beginPath();
      c.moveTo(-fw / 2 + 5, k);
      c.lineTo(fw / 2 - 5, k);
      c.stroke();
    }
    c.restore();
  }
  for (let i = 0; i < 2600; i++) {
    c.strokeStyle = rng.next() < 0.5 ? 'rgba(40,90,44,0.35)' : 'rgba(220,244,150,0.4)';
    c.lineWidth = 1;
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + rng.range(-2, 2), y - rng.range(3, 6));
    c.stroke();
  }
  for (let i = 0; i < 260; i++) {
    c.fillStyle = ['#fff6d8', '#ffd1dc', '#ffe27a', '#d7c8ff'][i % 4]!;
    c.beginPath();
    c.arc(rng.range(0, w - 90), rng.range(70, h), rng.range(1, 2.2), 0, 7);
    c.fill();
  }
  // Roads joining the places.
  const road = [...towns].sort((a, b) => a.x - b.x);
  for (const [width, col] of [
    [15, 'rgba(70,60,40,0.35)'],
    [12, '#d8c9a3'],
    [8, '#e8dcbb'],
  ] as const) {
    c.strokeStyle = col;
    c.lineWidth = width;
    c.beginPath();
    road.forEach((p, i) => {
      const q = { x: p.x, y: p.y + 24 };
      const prev = road[i - 1];
      if (!prev) c.moveTo(q.x, q.y);
      else c.bezierCurveTo((prev.x + q.x) / 2, prev.y + 24, (prev.x + q.x) / 2, q.y, q.x, q.y);
    });
    c.stroke();
  }
  // A worn yard under each place.
  for (const p of towns) {
    const g = c.createRadialGradient(p.x, p.y + 8, 10, p.x, p.y + 8, 74);
    g.addColorStop(0, 'rgba(236,222,184,0.9)');
    g.addColorStop(0.65, 'rgba(226,210,166,0.55)');
    g.addColorStop(1, 'rgba(226,210,166,0)');
    c.fillStyle = g;
    c.fillRect(p.x - 80, p.y - 70, 160, 160);
  }
  // The creek: shadowed bank, sand, shallows, deep.
  for (const [extra, col] of [
    [15, 'rgba(34,60,30,0.28)'],
    [10, '#9a8558'],
    [6, '#dcc894'],
    [1, '#8fd6dd'],
    [-4, '#54aecb'],
    [-10, '#3c8fb8'],
  ] as const) {
    c.strokeStyle = col;
    for (const seg of segments) {
      c.lineWidth = Math.max(4, (seg.halfWidth + extra) * 2);
      trace(c, seg.points);
      c.stroke();
    }
  }
  for (const seg of segments) {
    const first = seg.points[0]!;
    for (let i = 0; i < 50; i++) {
      const p = seg.points[Math.floor(rng.range(0, seg.points.length - 1))] ?? first;
      const q = seg.points[seg.points.indexOf(p) + 1] ?? p;
      const t = rng.next();
      const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const side = rng.next() < 0.5 ? -1 : 1;
      const off = side * (seg.halfWidth + rng.range(5, 12));
      const x = p.x + (q.x - p.x) * t - ((q.y - p.y) / len) * off;
      const y = p.y + (q.y - p.y) * t + ((q.x - p.x) / len) * off;
      c.fillStyle = ['#8c8a80', '#b5b0a0', '#6f7a52'][i % 3]!;
      c.beginPath();
      c.ellipse(x, y, rng.range(2, 6), rng.range(2, 4), 0, 0, 7);
      c.fill();
    }
  }
  // Beach and sea.
  const shore = (y: number, d: number) =>
    w - d + Math.sin(y * 0.018 + seed) * 9 + Math.sin(y * 0.05) * 3;
  for (const [d, col] of [
    [100, '#e9d8a0'],
    [88, '#f4e6b8'],
    [76, '#a9e6df'],
    [64, '#5cc0cf'],
    [44, '#2f93b8'],
    [20, '#21729b'],
  ] as const) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(w, 0);
    for (let y = 0; y <= h; y += 8) c.lineTo(shore(y, d), y);
    c.lineTo(w, h);
    c.fill();
  }
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
}
