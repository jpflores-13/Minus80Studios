import Phaser from 'phaser';
import type { Landscape } from '../systems/network';
import { TILE } from '../systems/network';
import type { Tile } from '../systems/terrain';
import type { BiomeName } from './art';
import { createRng } from '../utils/rng';

// Paints a whole level as one picture: forest floor, moss, clearings, streams, nurse logs, rock and
// firs. Terrain still follows the tile grid exactly. Set dressing per biome is documented in
// docs/SCIENCE.md ("Backdrop / set-dressing notes").

const RES = 2;

const GROUND: Record<BiomeName | 'plain', { base: string; light: string; dark: string }> = {
  plain: { base: '#2f5540', light: '96,140,84', dark: '14,34,26' },
  headwater: { base: '#2b5340', light: '92,142,86', dark: '10,32,26' },
  'end-of-stream': { base: '#4a5238', light: '140,130,82', dark: '30,32,20' },
  ridge: { base: '#4c5f42', light: '152,158,98', dark: '26,38,26' },
  floodplain: { base: '#3f6244', light: '136,160,92', dark: '20,42,28' },
};

type C = CanvasRenderingContext2D;

/** A wobbly blob around a tile, so neighbouring tiles melt into one shape. */
function blob(c: C, x: number, y: number, r: number, wob: () => number): void {
  c.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    const d = r * (0.94 + wob() * 0.12);
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  c.closePath();
  c.fill();
}

/** A fir from above: stacked, ragged stars of needles. */
export function firTop(c: C, x: number, y: number, r: number, rng: { next(): number }): void {
  c.fillStyle = 'rgba(4,14,10,0.45)';
  c.beginPath();
  c.ellipse(x + r * 0.22, y + r * 0.28, r, r * 0.95, 0, 0, Math.PI * 2);
  c.fill();
  const shades = ['#0f2a20', '#18402f', '#22573c', '#317049'];
  const turn = rng.next() * 6;
  shades.forEach((s, i) => {
    const R = r * (1 - i * 0.24);
    c.fillStyle = s;
    c.beginPath();
    const n = 11 - i;
    for (let k = 0; k < n * 2; k++) {
      const a = (k / (n * 2)) * Math.PI * 2 + turn + i * 0.4;
      const d = k % 2 ? R * 0.68 : R;
      c.lineTo(x - i * 0.6 + Math.cos(a) * d, y - i * 1.1 + Math.sin(a) * d);
    }
    c.closePath();
    c.fill();
  });
}

function fern(c: C, x: number, y: number, r: number, color: string): void {
  c.strokeStyle = color;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + x;
    const ex = x + Math.cos(a) * r;
    const ey = y + Math.sin(a) * r;
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(ex, ey);
    c.stroke();
    c.lineWidth = 0.8;
    for (let t = 0.3; t < 1; t += 0.2)
      for (const s of [-1, 1]) {
        const px = x + Math.cos(a) * r * t;
        const py = y + Math.sin(a) * r * t;
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(
          px + Math.cos(a + s * 0.9) * r * 0.3 * (1.1 - t),
          py + Math.sin(a + s * 0.9) * r * 0.3 * (1.1 - t),
        );
        c.stroke();
      }
  }
}

export function paintValley(
  scene: Phaser.Scene,
  land: Landscape,
  biome: BiomeName | undefined,
  seed: number,
): void {
  const W = land.cols * TILE;
  const H = land.rows * TILE;
  const key = 'valley';
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, W * RES, H * RES)!;
  const c = tex.context;
  const rng = createRng(seed);
  const wob = () => rng.next();
  c.scale(RES, RES);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const at = (tx: number, ty: number): Tile =>
    tx < 0 || ty < 0 || tx >= land.cols || ty >= land.rows
      ? 'barrier'
      : (land.tiles[ty * land.cols + tx] ?? 'floor');
  const each = (kind: Tile, fn: (x: number, y: number, tx: number, ty: number) => void) => {
    for (let ty = 0; ty < land.rows; ty++)
      for (let tx = 0; tx < land.cols; tx++)
        if (at(tx, ty) === kind) fn(tx * TILE + TILE / 2, ty * TILE + TILE / 2, tx, ty);
  };
  const soft = (x: number, y: number, r: number, rgb: string, a: number) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const tint = GROUND[biome ?? 'plain'];

  // Forest floor.
  c.fillStyle = tint.base;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < (W * H) / 9000; i++)
    soft(
      rng.range(0, W),
      rng.range(0, H),
      rng.range(30, 110),
      rng.next() < 0.5 ? tint.light : tint.dark,
      0.26,
    );
  for (let i = 0; i < (W * H) / 260; i++) {
    const x = rng.range(0, W);
    const y = rng.range(0, H);
    c.globalAlpha = 0.5;
    c.strokeStyle = `rgb(${rng.next() < 0.55 ? tint.light : tint.dark})`;
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + rng.range(-3, 3), y - rng.range(3, 9));
    c.stroke();
  }
  // Fallen needles and leaves; far more of them past the end of the stream.
  const litter = biome === 'end-of-stream' ? 900 : 2600;
  for (let i = 0; i < (W * H) / litter; i++) {
    c.globalAlpha = 0.7;
    c.fillStyle = ['#8a5a30', '#6e4a2c', '#b08347'][i % 3]!;
    c.beginPath();
    c.ellipse(rng.range(0, W), rng.range(0, H), rng.range(2, 4.5), 1.4, rng.range(0, 6), 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;

  // Sunlit clearings: warm, dry and bright, so they read as dangerous to a salamander.
  for (const [r, col] of [
    [25, 'rgba(188,160,96,0.55)'],
    [21, biome === 'floodplain' ? '#e0d4a4' : '#dcc88c'],
  ] as const) {
    c.fillStyle = col;
    each('clearing', (x, y) => blob(c, x, y, r, wob));
  }
  each('clearing', (x, y, tx, ty) => {
    soft(x, y, 26, '255,246,208', 0.35);
    for (let k = 0; k < 4; k++) {
      const gx = x + rng.range(-14, 14);
      const gy = y + rng.range(-14, 14);
      c.strokeStyle = k % 2 ? '#b39a4e' : '#8f8a4a';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(gx, gy);
      c.lineTo(gx + rng.range(-3, 3), gy - rng.range(5, 9));
      c.stroke();
    }
    if (biome === 'ridge' && (tx * 7 + ty * 13) % 11 === 0) {
      c.fillStyle = '#5b4128';
      c.beginPath();
      c.arc(x, y, 8, 0, 7);
      c.fill();
      c.fillStyle = '#b08a58';
      c.beginPath();
      c.arc(x - 0.6, y - 1, 6.4, 0, 7);
      c.fill();
      c.strokeStyle = '#7d5c37';
      c.lineWidth = 0.8;
      for (const rr of [2, 4]) {
        c.beginPath();
        c.arc(x - 0.6, y - 1, rr, 0, 7);
        c.stroke();
      }
    }
  });

  // Moss beds: a dark edge, then plump lit clumps.
  c.fillStyle = 'rgba(22,52,30,0.65)';
  each('moss', (x, y) => blob(c, x + 1, y + 2, 24, wob));
  c.fillStyle = '#4f7a42';
  each('moss', (x, y) => blob(c, x, y, 22, wob));
  each('moss', (x, y) => {
    for (let k = 0; k < 7; k++) {
      const mx = x + rng.range(-14, 14);
      const my = y + rng.range(-14, 14);
      const r = rng.range(3, biome === 'ridge' ? 4.5 : 6.5);
      c.fillStyle = 'rgba(30,62,30,0.5)';
      c.beginPath();
      c.arc(mx + 1, my + 1.4, r, 0, 7);
      c.fill();
      c.fillStyle = k % 2 ? '#6f9d54' : '#86b266';
      c.beginPath();
      c.arc(mx, my, r, 0, 7);
      c.fill();
      c.fillStyle = 'rgba(210,236,150,0.5)';
      c.beginPath();
      c.arc(mx - r * 0.3, my - r * 0.35, r * 0.4, 0, 7);
      c.fill();
    }
  });

  // Streams: one continuous ribbon through the middle of the stream tiles.
  const ribbon = (width: number, color: string) => {
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = width;
    each('stream', (x, y, tx, ty) => {
      c.beginPath();
      c.arc(x, y, width / 2, 0, 7);
      c.fill();
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
      ] as const)
        if (at(tx + dx, ty + dy) === 'stream') {
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + dx * TILE, y + dy * TILE);
          c.stroke();
        }
      if (
        at(tx + 1, ty) === 'stream' &&
        at(tx, ty + 1) === 'stream' &&
        at(tx + 1, ty + 1) === 'stream'
      )
        c.fillRect(x, y, TILE, TILE);
    });
  };
  ribbon(44, 'rgba(12,26,22,0.5)');
  ribbon(39, '#6b5a40');
  ribbon(34, '#2c6d86');
  ribbon(26, '#3f90a8');
  ribbon(14, '#62b4c4');
  each('stream', (x, y) => {
    for (let k = 0; k < 2; k++) {
      const a = rng.range(0, 7);
      const d = rng.range(15, 20);
      const r = rng.range(2, 4.6);
      const px = x + Math.cos(a) * d;
      const py = y + Math.sin(a) * d;
      if (at(Math.floor(px / TILE), Math.floor(py / TILE)) === 'barrier') continue;
      c.fillStyle = 'rgba(10,20,18,0.45)';
      c.beginPath();
      c.ellipse(px + 1, py + 1.5, r, r * 0.8, 0, 0, 7);
      c.fill();
      c.fillStyle = k ? '#8d938c' : '#6c756f';
      c.beginPath();
      c.ellipse(px, py, r, r * 0.8, 0, 0, 7);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.3)';
      c.beginPath();
      c.ellipse(px - r * 0.25, py - r * 0.3, r * 0.4, r * 0.25, 0, 0, 7);
      c.fill();
    }
  });

  // Nurse logs: bark, cut ends, moss and the seedlings that grow on them.
  each('log', (x, y, tx, ty) => {
    const joinR = at(tx + 1, ty) === 'log';
    const joinL = at(tx - 1, ty) === 'log';
    const x0 = x - (joinL ? 16 : 13);
    const x1 = x + (joinR ? 16 : 13);
    c.fillStyle = 'rgba(8,14,10,0.45)';
    c.fillRect(x0, y - 8, x1 - x0, 22);
    const g = c.createLinearGradient(0, y - 12, 0, y + 11);
    g.addColorStop(0, '#a5754a');
    g.addColorStop(0.4, '#7d5233');
    g.addColorStop(1, '#452b1a');
    c.fillStyle = g;
    c.fillRect(x0, y - 11, x1 - x0, 22);
    c.strokeStyle = 'rgba(40,22,12,0.55)';
    c.lineWidth = 1;
    for (let k = -8; k < 10; k += 4) {
      c.beginPath();
      c.moveTo(x0, y + k);
      c.lineTo(x1, y + k + rng.range(-1.5, 1.5));
      c.stroke();
    }
    if (!joinL) {
      c.fillStyle = '#c99c68';
      c.beginPath();
      c.ellipse(x0, y, 4.5, 11, 0, 0, 7);
      c.fill();
      c.strokeStyle = '#8a6238';
      for (const r of [0.35, 0.7]) {
        c.beginPath();
        c.ellipse(x0, y, 4.5 * r, 11 * r, 0, 0, 7);
        c.stroke();
      }
    }
    for (let k = 0; k < 4; k++) {
      c.fillStyle = k % 2 ? '#6f9d54' : '#4f7a42';
      c.beginPath();
      c.arc(rng.range(x0 + 4, x1), y - rng.range(6, 11), rng.range(2, 4), 0, 7);
      c.fill();
    }
    const sx = rng.range(x0 + 5, x1 - 4);
    c.strokeStyle = '#8fce6f';
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(sx, y - 8);
    c.lineTo(sx, y - 16);
    c.moveTo(sx, y - 12);
    c.lineTo(sx - 3, y - 15);
    c.moveTo(sx, y - 12);
    c.lineTo(sx + 3, y - 15);
    c.stroke();
  });

  // Understory on the open floor.
  each('floor', (x, y, tx, ty) => {
    const n = rng.next();
    const px = x + rng.range(-8, 8);
    const py = y + rng.range(-8, 8);
    if ((biome === 'headwater' || biome === undefined) && n < 0.2)
      fern(c, px, py, rng.range(7, 12), n < 0.1 ? '#5f9a5a' : '#427a4c');
    else if (biome === 'floodplain' && n < 0.22) {
      const r = rng.range(2, 5);
      c.fillStyle = '#6f7266';
      c.beginPath();
      c.ellipse(px, py + 1, r, r * 0.8, 0, 0, 7);
      c.fill();
      c.fillStyle = '#b3ae98';
      c.beginPath();
      c.ellipse(px, py, r, r * 0.75, 0, 0, 7);
      c.fill();
    } else if (biome === 'ridge' && n < 0.25) {
      c.strokeStyle = '#b9bd78';
      c.lineWidth = 1.1;
      for (let k = -2; k <= 2; k++) {
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(px + k * 2.4, py - 9 + Math.abs(k));
        c.stroke();
      }
    } else if (n > 0.965 && tx !== land.start.tx && ty !== land.start.ty) {
      c.fillStyle = '#f0e6cf';
      c.fillRect(px - 1, py, 2, 4);
      c.fillStyle = n > 0.98 ? '#d8663f' : '#e6b35c';
      c.beginPath();
      c.arc(px, py, 3.6, Math.PI, 0);
      c.fill();
    }
  });

  // Rock, then firs standing on it: everything here is solid.
  c.fillStyle = 'rgba(6,14,12,0.55)';
  each('barrier', (x, y) => c.fillRect(x - 15, y - 12, 34, 34));
  each('barrier', (x, y) => {
    c.fillStyle = '#3c4a48';
    c.beginPath();
    c.roundRect(x - 17, y - 17, 34, 34, 6);
    c.fill();
    c.fillStyle = '#566765';
    c.beginPath();
    c.moveTo(x - 15, y + rng.range(0, 8));
    c.lineTo(x - rng.range(4, 9), y - 14);
    c.lineTo(x + 13, y - rng.range(6, 12));
    c.lineTo(x + rng.range(2, 8), y + 5);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(150,170,160,0.35)';
    c.beginPath();
    c.moveTo(x - 9, y - 4);
    c.lineTo(x - 4, y - 13);
    c.lineTo(x + 8, y - 11);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(96,140,74,0.8)';
    c.beginPath();
    c.arc(x + rng.range(-12, 12), y + rng.range(-10, 12), rng.range(2, 5), 0, 7);
    c.fill();
  });
  each('barrier', (x, y) => {
    if (rng.next() < 0.72)
      firTop(c, x + rng.range(-3, 3), y + rng.range(-3, 3), rng.range(15, 20), rng);
  });
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  scene.add.image(0, 0, key).setOrigin(0).setDisplaySize(W, H).setDepth(0);
}
