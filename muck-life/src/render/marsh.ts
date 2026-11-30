import Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';
import type { Colormap } from '../config/progress';
import { SIM } from '../config/tuning';
import type { Distractor } from '../systems/distractors';
import type { OxygenField } from '../systems/oxygen';
import type { RootSystem, Segment } from '../systems/plant';
import { WORLD } from '../systems/session';
import { dotTexture, glowTexture, light } from '../ui/fx';
import { colorFor, LEGEND_MAX } from './colormap';

// Placeholder art, drawn procedurally. Every piece here maps to an entry in docs/ASSET_MANIFEST.csv
// so an artist can replace it with sprites without touching gameplay code.

export type ViewMode = 'natural' | 'imaging' | 'combined';

export const VIEW_LABEL: Record<ViewMode, string> = {
  natural: 'NATURAL SEDIMENT',
  imaging: 'OXYGEN IMAGING',
  combined: 'ROOTS + OXYGEN',
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function mixColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  return (
    (Math.round(lerp(ar, br, t)) << 16) |
    (Math.round(lerp(ag, bg, t)) << 8) |
    Math.round(lerp(ab, bb, t))
  );
}

/** Paints a canvas texture once and reuses it. */
function paint(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D, rnd: () => number) => void,
  seed = 7,
): string {
  if (scene.textures.exists(key)) return key;
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const tex = scene.textures.createCanvas(key, w, h)!;
  draw(tex.context, rnd);
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return key;
}

const rgba = (c: number, a: number) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function paintSky(
  c: CanvasRenderingContext2D,
  stops: [number, string][],
  hills: [string, number, number][],
): void {
  const g = c.createLinearGradient(0, 0, 0, 164);
  stops.forEach(([p, col]) => g.addColorStop(p, col));
  c.fillStyle = g;
  c.fillRect(0, 0, WORLD.width, 180);
  // Rolling treelines, hazier with distance.
  for (const [col, base, amp] of hills) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(0, 180);
    for (let x = 0; x <= WORLD.width; x += 4) {
      const y =
        base -
        amp * (0.5 + 0.5 * Math.sin(x * 0.006 + base)) -
        amp * 0.35 * Math.abs(Math.sin(x * 0.045 + amp)) -
        amp * 0.16 * Math.abs(Math.sin(x * 0.21));
      c.lineTo(x, y);
    }
    c.lineTo(WORLD.width, 180);
    c.fill();
  }
}

interface Reed {
  x: number;
  h: number;
  lean: number;
  w: number;
  shade: number;
}

/** The marsh above the mud: sky, treelines, sun and moon, reeds, water and cattails. */
export class Aboveground {
  private readonly night: Phaser.GameObjects.Image;
  private readonly dusk: Phaser.GameObjects.Image;
  private readonly sun: Phaser.GameObjects.Image;
  private readonly sunDisc: Phaser.GameObjects.Image;
  private readonly moon: Phaser.GameObjects.Image;
  private readonly moonDisc: Phaser.GameObjects.Image;
  private readonly clouds: Phaser.GameObjects.Image[] = [];
  private readonly stars: Phaser.GameObjects.Image[] = [];
  private readonly flies: { img: Phaser.GameObjects.Image; seed: number }[] = [];
  private readonly water: Phaser.GameObjects.Graphics;
  private readonly plants: Phaser.GameObjects.Graphics;
  private readonly reeds: Reed[] = [];
  private t = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly opts: { flowerSpikes: boolean; reducedMotion: boolean } = {
      flowerSpikes: false,
      reducedMotion: false,
    },
  ) {
    paint(scene, 'sky-day', WORLD.width, 180, (c) =>
      paintSky(
        c,
        [
          [0, '#5fb4c9'],
          [0.55, '#b9dfd2'],
          [1, '#f7e7b8'],
        ],
        [
          ['#9fc4ad', 132, 26],
          ['#7fa98a', 146, 24],
          ['#5d8a63', 160, 20],
        ],
      ),
    );
    paint(scene, 'sky-dusk', WORLD.width, 180, (c) =>
      paintSky(
        c,
        [
          [0, '#3b3f73'],
          [0.45, '#b65f78'],
          [0.8, '#f2a065'],
          [1, '#ffd48a'],
        ],
        [
          ['#7d5570', 132, 26],
          ['#573f5c', 146, 24],
          ['#33304a', 160, 20],
        ],
      ),
    );
    paint(scene, 'sky-night', WORLD.width, 180, (c) =>
      paintSky(
        c,
        [
          [0, '#070b1c'],
          [0.6, '#152347'],
          [1, '#2c4468'],
        ],
        [
          ['#15223d', 132, 26],
          ['#0f1a30', 146, 24],
          ['#0a1222', 160, 20],
        ],
      ),
    );
    paint(scene, 'cloud', 260, 80, (c, rnd) => {
      for (let i = 0; i < 26; i++) {
        const x = 30 + rnd() * 200;
        const y = 34 + rnd() * 22;
        const r = 12 + rnd() * 22;
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(255,255,255,0.35)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, 260, 80);
      }
    });
    paint(scene, 'moon', 64, 64, (c) => {
      c.fillStyle = '#f3f1df';
      c.beginPath();
      c.arc(32, 32, 22, 0, Math.PI * 2);
      c.fill();
      c.globalCompositeOperation = 'destination-out';
      c.beginPath();
      c.arc(42, 26, 19, 0, Math.PI * 2);
      c.fill();
    });
    scene.add.image(0, 0, 'sky-day').setOrigin(0).setDepth(0);
    this.dusk = scene.add.image(0, 0, 'sky-dusk').setOrigin(0).setDepth(0);
    this.night = scene.add.image(0, 0, 'sky-night').setOrigin(0).setDepth(0);
    for (let i = 0; i < 46; i++)
      this.stars.push(
        scene.add
          .image((i * 137) % WORLD.width, 6 + ((i * 53) % 104), dotTexture(scene))
          .setScale(0.12 + (i % 4) * 0.06)
          .setDepth(0),
      );
    this.sun = light(scene, 470, 74, 0xffd27a, 110, 0.55).setDepth(0);
    this.sunDisc = scene.add.image(470, 74, dotTexture(scene)).setDisplaySize(62, 62).setDepth(0);
    this.sunDisc.setTint(0xfff3cf);
    this.moon = light(scene, 820, 70, 0xaec6ff, 100, 0.5).setDepth(0);
    this.moonDisc = scene.add.image(820, 70, 'moon').setDepth(0);
    for (let i = 0; i < 5; i++)
      this.clouds.push(
        scene.add
          .image(140 + i * 290, 40 + ((i * 31) % 46), 'cloud')
          .setScale(0.8 + (i % 3) * 0.35, 0.6 + (i % 2) * 0.25)
          .setDepth(0),
      );
    this.water = scene.add.graphics().setDepth(1);
    this.plants = scene.add.graphics().setDepth(2);
    for (let i = 0; i < 12; i++)
      this.flies.push({
        img: scene.add
          .image(0, 0, glowTexture(scene))
          .setDisplaySize(16, 16)
          .setTint(0xd8ff8a)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(2),
        seed: i * 1.7,
      });
    for (let x = -6; x < WORLD.width + 10; x += 7)
      this.reeds.push({
        x: x + ((x * 13) % 5),
        h: 20 + (((x + 20) * 31) % 38),
        lean: (((x + 20) * 17) % 13) - 6,
        w: 2 + ((x + 20) % 3),
        shade: (((x + 20) * 7) % 10) / 10,
      });
  }

  /** light: 0 night … 1 day. */
  draw(
    dt: number,
    light01: number,
    ramets: { x: number; bornAt: number }[],
    simHour: number,
  ): void {
    this.t += this.opts.reducedMotion ? 0 : dt;
    const t = this.t;
    const twilight = 1 - Math.abs(light01 - 0.5) * 2;
    this.night.setAlpha(Phaser.Math.Clamp(1 - light01 * 1.6, 0, 1));
    this.dusk.setAlpha(Phaser.Math.Clamp(twilight * 1.2, 0, 1));
    const dark = 1 - light01;
    this.stars.forEach((s, i) => s.setAlpha(dark * (0.45 + 0.45 * Math.sin(t * 2 + i))));
    this.sun.setAlpha(light01 * 0.55).setY(74 + dark * 70);
    this.sunDisc.setAlpha(light01).setY(74 + dark * 70);
    this.moon.setAlpha(dark * 0.55);
    this.moonDisc.setAlpha(dark);
    this.clouds.forEach((c, i) => {
      c.setAlpha(0.25 + light01 * 0.6);
      c.x = ((140 + i * 290 + t * (4 + i)) % (WORLD.width + 320)) - 160;
    });
    for (const f of this.flies) {
      const a = t * 0.5 + f.seed * 3;
      f.img.setPosition(
        ((f.seed * 331 + t * 9) % (WORLD.width + 40)) - 20,
        128 + Math.sin(a) * 26 + Math.sin(a * 2.3) * 8,
      );
      f.img.setAlpha(dark * Math.max(0, Math.sin(t * 2.2 + f.seed * 5)) * 0.9);
    }
    const w = this.water;
    w.clear();
    const far = mixColor(0x122033, 0x7fb9b7, light01);
    const near = mixColor(0x0c1724, 0x3f7f86, light01);
    for (let i = 0; i < 5; i++) {
      w.fillStyle(mixColor(far, near, i / 4), 0.96);
      w.fillRect(0, 158 + i * 4.4, WORLD.width, 5);
    }
    // Glitter path under the sun or moon, and drifting ripples.
    const gx = light01 > 0.5 ? 470 : 820;
    for (let i = 0; i < 9; i++) {
      w.fillStyle(light01 > 0.5 ? 0xfff0c0 : 0xc9d8ff, 0.5 - i * 0.04);
      w.fillRect(gx - 26 + Math.sin(t * 2 + i * 1.9) * 14, 160 + i * 2, 46 - i * 2, 1.4);
    }
    w.lineStyle(1.5, mixColor(0x46627a, 0xe4f7ee, light01), 0.55);
    for (let k = 0; k < 16; k++) {
      const x = ((k * 97 + t * (8 + (k % 4) * 3)) % (WORLD.width + 80)) - 40;
      const y = 162 + (k % 5) * 3.4;
      w.lineBetween(x, y, x + 18 + (k % 3) * 12, y);
    }
    const p = this.plants;
    p.clear();
    // Reeds in front of the treeline.
    for (const r of this.reeds) {
      const sway = Math.sin(t * 0.9 + r.x * 0.03) * 3;
      p.fillStyle(
        mixColor(
          mixColor(0x0c1813, 0x142519, r.shade),
          mixColor(0x4f7a45, 0x86a95c, r.shade),
          light01,
        ),
        1,
      );
      p.fillTriangle(r.x - r.w, 160, r.x + r.w, 160, r.x + r.lean + sway, 160 - r.h);
    }
    for (const r of ramets)
      this.cattail(p, r.x, Math.min(1, (simHour - r.bornAt) / 40 + 0.35), light01);
  }

  /** One cattail ramet: curved strap leaves with a lit edge (and, optionally, a flower spike). */
  private cattail(g: Phaser.GameObjects.Graphics, x: number, maturity: number, l: number): void {
    const base = WORLD.soilTop - 1;
    const height = lerp(40, 150, Phaser.Math.Clamp(maturity, 0, 1));
    const blades = [-0.75, 0.8, -0.5, 0.55, -0.25, 0.28, 0.02];
    blades.forEach((lean, i) => {
      const h = height * (0.66 + ((i * 37) % 34) / 100);
      const sway = Math.sin(this.t * 1.1 + x * 0.02 + i * 0.8) * (3 + i * 0.5);
      const col = mixColor(0x15251a, i % 2 ? 0x5a8049 : 0x7aa35c, 0.3 + l * 0.7);
      const edge = mixColor(0x2a4450, 0xc9dd8e, 0.2 + l * 0.8);
      let px = x + (i - 3) * 1.2;
      let py = base;
      const seg = 7;
      for (let k = 1; k <= seg; k++) {
        const u = k / seg;
        const nx = x + (i - 3) * 1.2 + lean * 46 * u * u + sway * u * u;
        const ny = base - h * (u - 0.1 * Math.abs(lean) * u * u);
        const wd = 6.5 * (1 - u) + 1;
        g.lineStyle(wd, col, 1).lineBetween(px, py, nx, ny);
        g.lineStyle(Math.max(0.8, wd * 0.3), edge, 0.8);
        g.lineBetween(px - wd * 0.28, py, nx - wd * 0.2, ny);
        px = nx;
        py = ny;
      }
    });
    if (this.opts.flowerSpikes && maturity >= 1) {
      const sway = Math.sin(this.t * 0.8 + x) * 3;
      const top = base - height * 1.05;
      g.lineStyle(3, mixColor(0x1a2818, 0x6d8a4c, l), 1).lineBetween(x, base, x + sway, top);
      g.fillStyle(mixColor(0x2c1c12, 0x7a4a28, l), 1);
      g.fillRoundedRect(x + sway * 0.8 - 7, top + 14, 14, 42, 7);
      g.fillStyle(mixColor(0x46301f, 0xb27a48, l), 0.9);
      g.fillRoundedRect(x + sway * 0.8 - 5, top + 17, 4, 34, 2);
      g.lineStyle(2, 0x8a6a3a, 1).lineBetween(x + sway, top + 14, x + sway, top - 4);
    }
  }
}

/** Layered marsh mud: wavy strata, grains, pebbles, shell bits and old plant fibres. */
export function drawSediment(scene: Phaser.Scene, seed = 3): Phaser.GameObjects.Image {
  const H = WORLD.height - WORLD.soilTop;
  const key = paint(
    scene,
    `sediment-${seed}`,
    WORLD.width,
    H,
    (c, rnd) => {
      const base = c.createLinearGradient(0, 0, 0, H);
      base.addColorStop(0, '#6b5340');
      base.addColorStop(0.12, '#564231');
      base.addColorStop(0.5, '#3a2d25');
      base.addColorStop(1, '#1b1613');
      c.fillStyle = base;
      c.fillRect(0, 0, WORLD.width, H);
      // Wavy strata.
      for (let i = 0; i < 15; i++) {
        const y0 = 10 + (i / 15) * H;
        const ph = rnd() * 9;
        c.fillStyle = rgba(i % 2 ? 0x120d0a : 0x8a6a4c, 0.05 + rnd() * 0.07);
        c.beginPath();
        c.moveTo(0, y0);
        for (let x = 0; x <= WORLD.width; x += 12)
          c.lineTo(x, y0 + Math.sin(x * 0.008 + ph) * 12 + Math.sin(x * 0.03 + ph * 2) * 4);
        const th = 12 + rnd() * 26;
        for (let x = WORLD.width; x >= 0; x -= 12)
          c.lineTo(x, y0 + th + Math.sin(x * 0.007 + ph + 1) * 12);
        c.fill();
      }
      // Soft darker and warmer blotches.
      for (let i = 0; i < 70; i++) {
        const x = rnd() * WORLD.width;
        const y = rnd() * H;
        const r = 30 + rnd() * 90;
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        const col = rnd() < 0.6 ? 0x0e0a08 : 0x7a5638;
        g.addColorStop(0, rgba(col, 0.16));
        g.addColorStop(1, rgba(col, 0));
        c.fillStyle = g;
        c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // Old roots and plant fibres.
      for (let i = 0; i < 80; i++) {
        c.strokeStyle = rgba(rnd() < 0.5 ? 0x1a120d : 0x9a7a58, 0.16 + rnd() * 0.2);
        c.lineWidth = 0.6 + rnd() * 1.6;
        const x = rnd() * WORLD.width;
        const y = rnd() * H;
        c.beginPath();
        c.moveTo(x, y);
        c.bezierCurveTo(
          x + rnd() * 30 - 15,
          y + 14,
          x + rnd() * 50 - 25,
          y + 26,
          x + rnd() * 60 - 30,
          y + 30 + rnd() * 34,
        );
        c.stroke();
      }
      // Grains, lit from above.
      for (let i = 0; i < 2600; i++) {
        const x = rnd() * WORLD.width;
        const y = rnd() * H;
        const r = 0.5 + rnd() * rnd() * 2.6;
        const col = [0x8f7355, 0x241b15, 0xa88c6a, 0x5f4c3b][Math.floor(rnd() * 4)]!;
        c.fillStyle = rgba(col, 0.25 + rnd() * 0.5);
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fill();
      }
      // Pebbles and shell fragments.
      for (let i = 0; i < 46; i++) {
        const x = rnd() * WORLD.width;
        const y = 30 + rnd() * (H - 40);
        const r = 4 + rnd() * 9;
        c.save();
        c.translate(x, y);
        c.rotate(rnd() * 6);
        c.fillStyle = 'rgba(0,0,0,0.3)';
        c.beginPath();
        c.ellipse(1, 2, r, r * 0.7, 0, 0, 7);
        c.fill();
        const shell = rnd() < 0.22;
        const g = c.createLinearGradient(0, -r, 0, r);
        g.addColorStop(0, shell ? '#cdbfa6' : '#8b7a68');
        g.addColorStop(1, shell ? '#7d705e' : '#3b312a');
        c.fillStyle = g;
        c.beginPath();
        if (shell) c.arc(0, 0, r * 0.8, Math.PI, 0);
        else c.ellipse(0, 0, r, r * 0.68, 0, 0, 7);
        c.fill();
        if (shell) {
          c.strokeStyle = 'rgba(60,50,40,0.5)';
          c.lineWidth = 0.7;
          for (let k = -2; k <= 2; k++) {
            c.beginPath();
            c.moveTo(0, 0);
            c.lineTo(k * r * 0.35, -r * 0.7);
            c.stroke();
          }
        }
        c.restore();
      }
      // The wet, dark lip where mud meets water.
      const lip = c.createLinearGradient(0, 0, 0, 22);
      lip.addColorStop(0, 'rgba(12,20,22,0.75)');
      lip.addColorStop(1, 'rgba(12,20,22,0)');
      c.fillStyle = lip;
      c.fillRect(0, 0, WORLD.width, 22);
    },
    seed * 7919 + 11,
  );
  return scene.add.image(0, WORLD.soilTop, key).setOrigin(0).setDepth(3);
}

/** Roots and rhizomes, with young tissue pale and mature tissue browner. */
export class RootRenderer {
  readonly g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, depth = 6) {
    this.g = scene.add.graphics().setDepth(depth);
  }

  draw(plant: RootSystem, simHour: number, alpha: number, upTo = Infinity): void {
    const g = this.g;
    g.clear();
    if (alpha <= 0) return;
    // Draw rhizomes last so they sit on top of the roots that sprout from them.
    const order = [...plant.segments].sort((a, b) => rank(a) - rank(b));
    for (const seg of order) this.segment(seg, simHour, alpha, upTo);
  }

  private segment(seg: Segment, now: number, alpha: number, upTo: number): void {
    const g = this.g;
    const pts = seg.points.filter((p) => p.born <= upTo);
    if (pts.length < 2) return;
    const width = seg.organ === 'rhizome' ? 11 : seg.organ === 'adventitious' ? 4.5 : 1.8;
    const young = seg.organ === 'rhizome' ? 0xeadcbc : 0xf4ead2;
    const old = seg.organ === 'rhizome' ? 0x9c7b52 : seg.organ === 'lateral' ? 0xb79b72 : 0xa98a5f;
    // Dark outline for readability against mud.
    g.lineStyle(width + 2.5, 0x1b1511, alpha * 0.7);
    g.beginPath();
    g.moveTo(pts[0]!.x, pts[0]!.y);
    for (const p of pts) g.lineTo(p.x, p.y);
    g.strokePath();
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      const age = Math.min(1, (now - b.born) / 120);
      const w = seg.organ === 'adventitious' ? width * (0.65 + 0.35 * (1 - i / pts.length)) : width;
      const col = mixColor(young, old, age);
      g.lineStyle(w, mixColor(col, 0x2a1c12, 0.28), alpha);
      g.lineBetween(a.x + 0.6, a.y + 0.8, b.x + 0.6, b.y + 0.8);
      g.lineStyle(w * 0.72, col, alpha);
      g.lineBetween(a.x - 0.4, a.y - 0.5, b.x - 0.4, b.y - 0.5);
      if (w > 3) {
        g.lineStyle(w * 0.22, 0xfff6e0, alpha * 0.55 * (1 - age * 0.6));
        g.lineBetween(a.x - w * 0.18, a.y - w * 0.22, b.x - w * 0.18, b.y - w * 0.22);
      }
    }
    const tip = pts[pts.length - 1]!;
    if (seg.organ === 'rhizome') {
      // Nodes with papery scale leaves — what makes a rhizome a stem, not a root.
      for (
        let i = 12;
        i < pts.length - 2;
        i += Math.round(SIM.rhizomeNodeSpacing / SIM.pointSpacing)
      ) {
        const p = pts[i]!;
        g.lineStyle(2, 0x6d5236, alpha);
        g.lineBetween(p.x, p.y - 6, p.x, p.y + 6);
        g.fillStyle(0xcdb389, alpha * 0.9);
        g.fillTriangle(p.x, p.y - 5, p.x + 9, p.y - 9, p.x + 4, p.y - 2);
      }
      if (seg.growing) {
        const prev = pts[pts.length - 2]!;
        const ang = Math.atan2(tip.y - prev.y, tip.x - prev.x);
        g.fillStyle(0xf6ecd4, alpha);
        g.fillTriangle(
          tip.x + Math.cos(ang) * 12,
          tip.y + Math.sin(ang) * 12,
          tip.x + Math.cos(ang + 1.9) * 6,
          tip.y + Math.sin(ang + 1.9) * 6,
          tip.x + Math.cos(ang - 1.9) * 6,
          tip.y + Math.sin(ang - 1.9) * 6,
        );
      }
    } else if (seg.organ === 'adventitious' && seg.growing) {
      g.fillStyle(0xfff8e6, alpha);
      g.fillCircle(tip.x, tip.y, 3.2);
      g.fillStyle(0xd9b98a, alpha);
      g.fillCircle(tip.x, tip.y + 1, 1.6);
    }
  }
}

function rank(s: Segment): number {
  return s.organ === 'lateral' ? 0 : s.organ === 'adventitious' ? 1 : 2;
}

/** The optode heatmap: one pixel per grid cell, scaled up with smoothing. */
export class Heatmap {
  readonly image: Phaser.GameObjects.Image;
  private readonly bloom: Phaser.GameObjects.Image;
  private readonly tex: Phaser.Textures.CanvasTexture;
  private readonly img: ImageData;

  constructor(
    scene: Phaser.Scene,
    private readonly field: OxygenField,
    key = 'heatmap',
    depth = 5,
  ) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    this.tex = scene.textures.createCanvas(key, field.cols, field.rows)!;
    this.tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.img = this.tex.context.createImageData(field.cols, field.rows);
    this.image = scene.add
      .image(field.originX, field.originY, key)
      .setOrigin(0)
      .setDisplaySize(field.cols * field.cell, field.rows * field.cell)
      .setDepth(depth);
    this.bloom = scene.add
      .image(field.originX, field.originY, key)
      .setOrigin(0)
      .setDisplaySize(field.cols * field.cell, field.rows * field.cell)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.28)
      .setDepth(depth + 0.2);
  }

  /**
   * mode 'imaging': opaque optode sheet. 'combined': transparent where oxygen is low so the
   * sediment and roots show through. `values` overrides the live field (time-lapse playback).
   */
  draw(
    map: Colormap,
    mode: ViewMode,
    imaging: { left: number; right: number },
    values?: (i: number) => number,
  ): void {
    this.image.setVisible(mode !== 'natural');
    this.bloom.setVisible(mode === 'combined' && map === 'optode');
    if (mode === 'natural') return;
    const { cols, rows, cell, originX } = this.field;
    const d = this.img.data;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const v = values ? values(i) : this.field.o[i]!;
        const x = originX + (c + 0.5) * cell;
        const inside = x >= imaging.left && x <= imaging.right;
        const [cr, cg, cb] = colorFor(map, inside ? v : 0);
        const k = i * 4;
        d[k] = cr;
        d[k + 1] = cg;
        d[k + 2] = cb;
        d[k + 3] = !inside
          ? mode === 'imaging'
            ? 255
            : 0
          : mode === 'imaging'
            ? 255
            : Math.round(255 * Math.min(0.92, Math.max(0, (v - 1.5) / 9)));
      }
    }
    this.tex.context.putImageData(this.img, 0, 0);
    this.tex.refresh();
  }
}

/** Imaging artefacts: hard-edged or speckled, never the smooth plume shape of real pools. */
export function drawDistractors(
  g: Phaser.GameObjects.Graphics,
  items: Distractor[],
  t: number,
  mode: ViewMode,
): void {
  g.clear();
  if (mode === 'natural') return;
  for (const d of items) {
    const fade = Math.min(1, d.age / 0.3, (d.life - d.age) / 0.5);
    if (d.kind === 'particle') {
      const s = d.size * 0.5;
      g.fillStyle(0xf8f4e8, fade * 0.9);
      g.fillRect(d.x - s / 2, d.y - s / 2, s, s);
      g.lineStyle(1.5, 0xffffff, fade * 0.8);
      g.lineBetween(d.x - s * 1.4, d.y, d.x + s * 1.4, d.y);
      g.lineBetween(d.x, d.y - s * 1.4, d.x, d.y + s * 1.4);
    } else if (d.kind === 'fluorescence') {
      const flick = 0.55 + 0.45 * Math.sin(t * 14 + d.id);
      g.fillStyle(0xd9e98a, fade * flick * 0.8);
      const s = d.size;
      g.fillTriangle(d.x, d.y - s, d.x + s * 0.7, d.y, d.x, d.y + s);
      g.fillTriangle(d.x, d.y - s, d.x - s * 0.7, d.y, d.x, d.y + s);
    } else {
      for (let k = 0; k < 14; k++) {
        const ox = Math.sin(d.id * 7.1 + k * 2.3) * d.size;
        const oy = Math.cos(d.id * 3.7 + k * 1.7) * d.size;
        g.fillStyle(0xe4f6f2, fade * (0.4 + ((k * 13 + Math.floor(t * 20)) % 6) / 10));
        g.fillRect(d.x + ox, d.y + oy, 2.5, 2.5);
      }
    }
  }
}

export function legendGradient(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  map: Colormap,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  const steps = 40;
  for (let i = 0; i < steps; i++) {
    const [r, gg, b] = colorFor(map, (i / (steps - 1)) * LEGEND_MAX);
    g.fillStyle((r << 16) | (gg << 8) | b, 1);
    g.fillRect(x + (i * w) / steps, y, w / steps + 1, h);
  }
  g.lineStyle(1, PALETTE.cream, 0.6);
  g.strokeRect(x, y, w, h);
  return g;
}
