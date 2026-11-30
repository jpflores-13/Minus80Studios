import Phaser from 'phaser';
import { gradient, light, lightShafts, motes, vignette } from '../ui/fx';

// Painted underwater scenery and wildlife. Body plans follow the notes in art.ts: general,
// well-established shapes only, nothing species-specific that we cannot support.

type Ctx = CanvasRenderingContext2D;

function paint(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx) => void) {
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, w, h)!;
  draw(t.context);
  t.refresh();
  t.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return key;
}

const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function bodyGradient(c: Ctx, top: string, bottom: string, y0: number, y1: number) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  return g;
}

function seal(c: Ctx, leopard: boolean): void {
  c.translate(128, 64);
  c.fillStyle = bodyGradient(
    c,
    leopard ? '#6d7f8c' : '#7c8896',
    leopard ? '#d7dfe2' : '#c9d2d6',
    -30,
    30,
  );
  // body
  c.beginPath();
  c.moveTo(-104, -2);
  c.bezierCurveTo(-60, -36, 30, -38, 76, -16);
  c.bezierCurveTo(90, -10, 90, 12, 76, 16);
  c.bezierCurveTo(30, 34, -56, 30, -104, 2);
  c.fill();
  // rear flippers
  c.fillStyle = '#5b6b77';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(-98, 0);
    c.quadraticCurveTo(-118, s * 6, -126, s * 20);
    c.quadraticCurveTo(-108, s * 16, -96, s * 4);
    c.fill();
  }
  // head
  const hr = leopard ? 1.35 : 1;
  c.fillStyle = bodyGradient(
    c,
    leopard ? '#647784' : '#76828f',
    leopard ? '#d7dfe2' : '#c3ccd1',
    -20,
    22,
  );
  c.beginPath();
  c.ellipse(82, -3, 28 * hr, 17 * hr * (leopard ? 0.85 : 1), 0.08, 0, 7);
  c.fill();
  // fore flipper
  c.fillStyle = '#566571';
  c.beginPath();
  c.moveTo(30, 14);
  c.quadraticCurveTo(14, 46, -8, 50);
  c.quadraticCurveTo(-2, 28, 8, 16);
  c.fill();
  // spots
  const r = random(leopard ? 5 : 9);
  c.fillStyle = 'rgba(40,52,62,0.45)';
  for (let i = 0; i < 46; i++) {
    const x = -80 + r() * 140;
    const y = -20 + r() * 34;
    if (Math.abs(y) > 26 - Math.abs(x) * 0.14) continue;
    c.beginPath();
    c.ellipse(x, y, 1.4 + r() * 3, 1.2 + r() * 2, 0, 0, 7);
    c.fill();
  }
  c.fillStyle = '#0c1418';
  c.beginPath();
  c.arc(90 * (leopard ? 1.02 : 1), -8, 3.6, 0, 7);
  c.fill();
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(91 * (leopard ? 1.02 : 1), -9, 1.2, 0, 7);
  c.fill();
  c.strokeStyle = 'rgba(15,25,30,0.8)';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(88, 6);
  c.quadraticCurveTo(leopard ? 108 : 100, 8, leopard ? 116 : 108, 1);
  c.stroke();
}

function penguin(c: Ctx): void {
  c.translate(128, 64);
  c.fillStyle = '#16222b';
  c.beginPath();
  c.moveTo(-74, 2);
  c.bezierCurveTo(-40, -34, 30, -32, 58, -10);
  c.bezierCurveTo(66, -2, 60, 14, 46, 16);
  c.bezierCurveTo(10, 30, -40, 26, -74, 2);
  c.fill();
  c.fillStyle = bodyGradient(c, '#ffffff', '#c9dbe4', 0, 26);
  c.beginPath();
  c.moveTo(-58, 8);
  c.bezierCurveTo(-30, 2, 20, 4, 44, 8);
  c.bezierCurveTo(30, 26, -30, 26, -58, 8);
  c.fill();
  c.fillStyle = '#16222b';
  c.beginPath();
  c.ellipse(60, -8, 21, 16, 0, 0, 7);
  c.fill();
  c.fillStyle = '#3a2a22';
  c.beginPath();
  c.moveTo(78, -12);
  c.lineTo(96, -5);
  c.lineTo(78, -1);
  c.fill();
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(64, -11, 5, 0, 7);
  c.fill();
  c.fillStyle = '#0a0f12';
  c.beginPath();
  c.arc(65, -11, 2.6, 0, 7);
  c.fill();
  c.fillStyle = '#22343f';
  c.beginPath();
  c.moveTo(14, 2);
  c.quadraticCurveTo(-18, 42, -42, 44);
  c.quadraticCurveTo(-30, 18, -8, -2);
  c.fill();
  c.fillStyle = '#d99a5b';
  c.beginPath();
  c.moveTo(-70, 2);
  c.lineTo(-92, 10);
  c.lineTo(-74, 12);
  c.fill();
}

function icefish(c: Ctx): void {
  c.translate(128, 64);
  c.globalAlpha = 0.92;
  c.fillStyle = bodyGradient(c, '#a9c8d2', '#eef8fa', -24, 24);
  c.beginPath();
  c.moveTo(-80, 0);
  c.bezierCurveTo(-30, -26, 40, -26, 70, -10);
  c.lineTo(104, -2);
  c.lineTo(100, 8);
  c.lineTo(70, 12);
  c.bezierCurveTo(40, 22, -30, 18, -80, 0);
  c.fill();
  c.fillStyle = 'rgba(150,190,202,0.8)';
  c.beginPath();
  c.moveTo(-76, 0);
  c.lineTo(-112, -24);
  c.lineTo(-104, 0);
  c.lineTo(-112, 24);
  c.fill();
  c.beginPath();
  c.moveTo(-40, -16);
  c.quadraticCurveTo(0, -48, 36, -20);
  c.fill();
  c.beginPath();
  c.moveTo(30, 6);
  c.quadraticCurveTo(10, 38, -6, 30);
  c.quadraticCurveTo(4, 14, 14, 4);
  c.fill();
  c.strokeStyle = 'rgba(90,130,145,0.35)';
  for (let i = 0; i < 9; i++) {
    c.beginPath();
    c.arc(-60 + i * 12, 0, 12, -0.8, 0.8);
    c.stroke();
  }
  c.globalAlpha = 1;
  c.fillStyle = '#f4f6ee';
  c.beginPath();
  c.arc(62, -6, 8, 0, 7);
  c.fill();
  c.fillStyle = '#0b1418';
  c.beginPath();
  c.arc(63, -6, 4.6, 0, 7);
  c.fill();
}

function krill(c: Ctx): void {
  const r = random(21);
  for (let i = 0; i < 26; i++) {
    c.save();
    c.translate(30 + r() * 196, 16 + r() * 96);
    c.rotate((r() - 0.5) * 0.7);
    const s = 0.6 + r() * 0.6;
    c.scale(s, s);
    c.strokeStyle = 'rgba(255,176,150,0.95)';
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-14, 3);
    c.quadraticCurveTo(0, -6, 14, 0);
    c.stroke();
    c.lineWidth = 1;
    for (let k = 0; k < 5; k++) {
      c.beginPath();
      c.moveTo(-8 + k * 4, 1);
      c.lineTo(-11 + k * 4, 9);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(14, -1);
    c.lineTo(30, -8);
    c.moveTo(14, 0);
    c.lineTo(31, -2);
    c.stroke();
    c.fillStyle = '#16100e';
    c.beginPath();
    c.arc(14, -2, 2.4, 0, 7);
    c.fill();
    c.restore();
  }
}

const ANIMALS: Record<string, (c: Ctx) => void> = {
  weddellSeal: (c) => seal(c, false),
  leopardSeal: (c) => seal(c, true),
  adeliePenguin: penguin,
  icefish,
  krillSwarm: krill,
};

/** Display width (px) for each animal's painting. */
export const ANIMAL_WIDTH: Record<string, number> = {
  weddellSeal: 170,
  leopardSeal: 200,
  adeliePenguin: 104,
  icefish: 110,
  krillSwarm: 130,
};

export function animalTexture(scene: Phaser.Scene, id: string): string {
  return paint(scene, `ocean-${id}`, 256, 128, ANIMALS[id] ?? krill);
}

export function diverTexture(scene: Phaser.Scene): string {
  return paint(scene, 'ocean-diver', 160, 90, (c) => {
    c.translate(76, 46);
    c.fillStyle = '#12222b';
    c.beginPath();
    c.roundRect(-24, -12, 52, 22, 11);
    c.fill();
    c.fillStyle = '#f2c978';
    c.beginPath();
    c.roundRect(-18, -26, 36, 13, 6);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.5)';
    c.fillRect(-14, -24, 24, 3);
    c.strokeStyle = '#12222b';
    c.lineCap = 'round';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(-22, 2);
    c.lineTo(-46, -4);
    c.moveTo(-22, 4);
    c.lineTo(-44, 14);
    c.moveTo(18, 6);
    c.lineTo(34, 16);
    c.stroke();
    c.fillStyle = '#e58b78';
    for (const y of [-6, 14]) {
      c.beginPath();
      c.moveTo(-44, y - 3);
      c.lineTo(-70, y - 10);
      c.lineTo(-72, y + 6);
      c.lineTo(-44, y + 4);
      c.fill();
    }
    c.fillStyle = '#1b333f';
    c.beginPath();
    c.arc(34, -4, 14, 0, 7);
    c.fill();
    c.fillStyle = '#8ad9e6';
    c.beginPath();
    c.ellipse(40, -4, 8, 9, 0, 0, 7);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.fillRect(37, -9, 3, 6);
    c.fillStyle = '#cfe7ea';
    c.beginPath();
    c.roundRect(34, 10, 18, 12, 3);
    c.fill();
    c.fillStyle = '#071e2d';
    c.beginPath();
    c.arc(46, 16, 4, 0, 7);
    c.fill();
  });
}

/** The whole underwater backdrop: water, ice ceiling, light, drifting plankton, sea floor. */
export function underIce(scene: Phaser.Scene, seed = 1, floor = true): void {
  const { width: w, height: h } = scene.scale;
  gradient(scene, 'sea', [
    [0, 0x8fd6e0],
    [0.12, 0x3f9bb6],
    [0.45, 0x145373],
    [0.8, 0x0a2c45],
    [1, 0x051726],
  ]).setDepth(-20);
  light(scene, w * 0.6, -40, 0xd8fbff, 520, 0.5).setDepth(-19);
  lightShafts(scene, 0xbff4ff, 7, 0.2, h, -18);
  if (floor) {
    for (let layer = 0; layer < 3; layer++) {
      const key = paint(scene, `ocean-floor-${seed}-${layer}`, w, 260, (c) => {
        const r = random(seed * 91 + layer * 17 + 3);
        const col = ['#0d3550', '#0a2840', '#061a2c'][layer]!;
        const base = [70, 120, 176][layer]!;
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(0, 260);
        for (let x = 0; x <= w; x += 8)
          c.lineTo(x, base + Math.sin(x * 0.006 + layer * 2 + seed) * 24 + Math.sin(x * 0.027) * 8);
        c.lineTo(w, 260);
        c.fill();
        // Sponges, soft corals and boulders.
        for (let i = 0; i < 15; i++) {
          const x = r() * w;
          const y = base + Math.sin(x * 0.006 + layer * 2 + seed) * 24 + 10;
          const kind = r();
          const tint = layer === 2 ? ['#12354a', '#3b2b4a', '#4a3040'][Math.floor(r() * 3)]! : col;
          c.fillStyle = tint;
          c.strokeStyle = tint;
          if (kind < 0.35) {
            c.lineWidth = 5;
            for (let k = -3; k <= 3; k++) {
              c.beginPath();
              c.moveTo(x, y);
              c.quadraticCurveTo(x + k * 8, y - 22, x + k * 13, y - 36 - r() * 26);
              c.stroke();
            }
          } else if (kind < 0.7) {
            for (let k = 0; k < 3; k++) {
              const hh = 26 + r() * 40;
              c.beginPath();
              c.roundRect(x + k * 17, y - hh, 15, hh + 12, 7);
              c.fill();
            }
          } else {
            c.beginPath();
            c.ellipse(x, y, 26 + r() * 30, 14 + r() * 14, 0, 0, 7);
            c.fill();
          }
        }
      });
      scene.add
        .image(0, h - 260, key)
        .setOrigin(0)
        .setDepth(-17 + layer);
    }
  }
  const ice = paint(scene, 'ocean-ice', w, 120, (c) => {
    const r = random(44);
    const g = c.createLinearGradient(0, 0, 0, 120);
    g.addColorStop(0, '#f4feff');
    g.addColorStop(0.6, '#a9dfe8');
    g.addColorStop(1, 'rgba(80,170,190,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(w, 0);
    for (let x = w; x >= 0; x -= 26) c.lineTo(x, 34 + r() * 26 + Math.sin(x * 0.01) * 14);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 26; i++) {
      c.lineWidth = 1 + r() * 2;
      const x = r() * w;
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + r() * 60 - 30, 18);
      c.lineTo(x + r() * 70 - 35, 40);
      c.stroke();
    }
  });
  scene.add.image(0, 0, ice).setOrigin(0).setDepth(-14);
  motes(scene, {
    color: [0xe6fbff, 0xbfeef2, 0x9ff0d0],
    count: 70,
    speedX: [-9, 9],
    speedY: [2, 16],
    scale: [0.08, 0.34],
    alpha: 0.75,
    depth: -13,
  });
  vignette(scene, 0x020c16, 0.7, 4);
}

/** A microscope eyepiece: the lit field, its glass rim, and everything outside in shadow. */
export function eyepiece(
  scene: Phaser.Scene,
  x: number,
  y: number,
  radius: number,
  tone: number,
): void {
  const { width: w, height: h } = scene.scale;
  scene.add.rectangle(0, 0, w, h, 0x03090f).setOrigin(0).setDepth(-20);
  const css = `${(tone >> 16) & 255},${(tone >> 8) & 255},${tone & 255}`;
  const size = Math.ceil(radius * 2 + 120);
  const key = paint(scene, `eyepiece-${tone}-${Math.round(radius)}`, size, size, (c) => {
    const m = size / 2;
    const glow = c.createRadialGradient(m, m, 0, m, m, radius);
    glow.addColorStop(0, `rgba(${css},0.95)`);
    glow.addColorStop(0.7, `rgba(${css},0.6)`);
    glow.addColorStop(1, `rgba(${css},0.2)`);
    c.fillStyle = glow;
    c.beginPath();
    c.arc(m, m, radius, 0, 7);
    c.fill();
    const r = random(77);
    for (let i = 0; i < 90; i++) {
      const a = r() * 7;
      const d = Math.sqrt(r()) * radius * 0.96;
      c.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.07})`;
      c.beginPath();
      c.arc(m + Math.cos(a) * d, m + Math.sin(a) * d, 1 + r() * 9, 0, 7);
      c.fill();
    }
    for (let k = 0; k < 4; k++) {
      c.lineWidth = [26, 12, 5, 2][k]!;
      c.strokeStyle = ['#0c1b26', '#1d3a4b', '#6fa8b8', 'rgba(255,255,255,0.8)'][k]!;
      c.beginPath();
      c.arc(m, m, radius + [14, 14, 8, 6][k]!, k === 3 ? 3.4 : 0, k === 3 ? 4.6 : 7);
      c.stroke();
    }
  });
  scene.add.image(x, y, key).setDepth(-15);
  light(scene, x, y, tone, radius * 1.5, 0.25).setDepth(-16);
  motes(scene, {
    color: 0xffffff,
    count: 22,
    speedX: [-6, 6],
    speedY: [-6, 6],
    alpha: 0.3,
    scale: [0.06, 0.2],
    depth: -14,
    area: { x: x - radius * 0.7, y: y - radius * 0.7, w: radius * 1.4, h: radius * 1.4 },
  });
}
