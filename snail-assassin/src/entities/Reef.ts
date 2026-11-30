import Phaser from 'phaser';
import { createRng, type Rng } from '../utils/rng';
import { prefersReducedMotion } from '../utils/accessibility';
import { fxBudget, lightShafts, motes, vignette } from '../ui/fx';

type Ctx = CanvasRenderingContext2D;

// The reef seen from above: rippled sand, coral gardens, seagrass that sways, moving caustic light,
// drifting plankton. Painted once per seed, then reused.
export class Reef {
  private caustics: Phaser.GameObjects.TileSprite[] = [];
  private blades: { img: Phaser.GameObjects.Image; phase: number }[] = [];
  private readonly still = prefersReducedMotion() || fxBudget() === 0;

  constructor(scene: Phaser.Scene, seed: number) {
    const { width, height } = scene.scale;
    const key = `reef-${seed}`;
    if (!scene.textures.exists(key)) {
      const t = scene.textures.createCanvas(key, width, height)!;
      paintReef(t.context, width, height, createRng(seed));
      t.refresh();
      t.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    scene.add.image(0, 0, key).setOrigin(0).setDepth(-10);
    causticTexture(scene);
    for (let i = 0; i < 2; i++)
      this.caustics.push(
        scene.add
          .tileSprite(0, 0, width, height, 'caustics')
          .setOrigin(0)
          .setTileScale(i ? 1.9 : 1.3)
          .setAlpha(i ? 0.16 : 0.22)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(i ? 0x9ff5ff : 0xfff2c8)
          .setDepth(-8),
      );
    bladeTexture(scene);
    const rng = createRng(seed + 1);
    for (const [cx, cy] of grassBeds(width, height, createRng(seed + 2)))
      for (let i = 0; i < 26; i++) {
        const y = cy + rng.range(-46, 46);
        const img = scene.add
          .image(cx + rng.range(-74, 74), y, 'blade')
          .setOrigin(0.5, 1)
          .setScale(rng.range(0.6, 1.1), rng.range(0.6, 1.25))
          .setTint([0x4f8a4a, 0x79b06a, 0x2f6a52, 0xa3c877][Math.floor(rng.range(0, 4))]!)
          .setDepth(-6 + y / 10000);
        this.blades.push({ img, phase: rng.range(0, 6) });
      }
    lightShafts(scene, 0xcffff2, 5, 0.1, height, -4);
    motes(scene, {
      color: [0xffffff, 0xcfe9ef, 0xbff5dc],
      count: 50,
      speedX: [4, 18],
      speedY: [-6, 6],
      alpha: 0.6,
      scale: [0.08, 0.3],
      depth: 20,
    });
    vignette(scene, 0x031220, 0.85, 22);
  }

  update(time: number, _dt: number): void {
    if (this.still) return;
    this.caustics.forEach((c, i) => {
      c.tilePositionX = time * (i ? -0.012 : 0.016);
      c.tilePositionY = Math.sin(time / 2600 + i * 2) * 26 + time * 0.005;
    });
    for (const b of this.blades) b.img.setAngle(Math.sin(time / 900 + b.phase) * 9);
  }
}

function grassBeds(w: number, h: number, rng: Rng): [number, number][] {
  return Array.from({ length: 6 }, () => [rng.range(100, w - 100), rng.range(110, h - 70)]);
}

function bladeTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('blade')) return;
  const t = scene.textures.createCanvas('blade', 14, 46)!;
  const c = t.context;
  const g = c.createLinearGradient(0, 46, 0, 0);
  g.addColorStop(0, '#8a8a8a');
  g.addColorStop(1, '#ffffff');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(4, 46);
  c.quadraticCurveTo(0, 20, 9, 0);
  c.quadraticCurveTo(12, 22, 9, 46);
  c.fill();
  t.refresh();
  t.setFilter(Phaser.Textures.FilterMode.LINEAR);
}

function causticTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('caustics')) return;
  const n = 256;
  const t = scene.textures.createCanvas('caustics', n, n)!;
  const img = t.context.createImageData(n, n);
  const k = (Math.PI * 2) / n;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      // Sums of whole-number waves tile perfectly.
      const a = Math.sin(k * (3 * x + 2 * y) + 2 * Math.sin(k * 2 * y));
      const b = Math.sin(k * (-2 * x + 4 * y) + 2 * Math.sin(k * 3 * x));
      const v = Math.max(0, 1 - Math.abs(a + b) * 1.15) ** 3;
      const i = (y * n + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = v * 255;
    }
  t.context.putImageData(img, 0, 0);
  t.refresh();
  t.setFilter(Phaser.Textures.FilterMode.LINEAR);
}

function shadow(c: Ctx, x: number, y: number, rx: number, ry: number): void {
  c.fillStyle = 'rgba(40,28,14,0.32)';
  c.beginPath();
  c.ellipse(x + 6, y + 9, rx, ry, 0, 0, 7);
  c.fill();
}

function blob(c: Ctx, x: number, y: number, r: number, light: string, dark: string): void {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, light);
  g.addColorStop(1, dark);
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
}

function paintReef(c: Ctx, w: number, h: number, rng: Rng): void {
  const base = c.createRadialGradient(w / 2, h / 2, 80, w / 2, h / 2, w * 0.65);
  base.addColorStop(0, '#e6d3a4');
  base.addColorStop(0.6, '#c7ac7a');
  base.addColorStop(1, '#5f8087');
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  // Sand ripples: a light crest and a soft shadow.
  for (let y = 8; y < h; y += 15) {
    for (const [off, col] of [
      [0, 'rgba(255,245,214,0.35)'],
      [5, 'rgba(104,80,44,0.2)'],
    ] as const) {
      c.strokeStyle = col;
      c.lineWidth = 3;
      c.beginPath();
      for (let x = -10; x <= w; x += 14) {
        const yy = y + off + Math.sin(x * 0.02 + y * 0.6) * 6 + Math.sin(x * 0.006 + y) * 9;
        if (x < 0) c.moveTo(x, yy);
        else c.lineTo(x, yy);
      }
      c.stroke();
    }
  }
  for (let i = 0; i < 1500; i++) {
    c.fillStyle = rng.next() < 0.5 ? 'rgba(255,250,230,0.5)' : 'rgba(96,74,40,0.35)';
    c.fillRect(rng.range(0, w), rng.range(0, h), 1.5, 1.5);
  }
  // Shells and starfish.
  for (let i = 0; i < 16; i++) {
    const x = rng.range(30, w - 30);
    const y = rng.range(60, h - 30);
    c.save();
    c.translate(x, y);
    c.rotate(rng.range(0, 6));
    if (i % 3 === 0) {
      c.fillStyle = ['#e0715a', '#f0a08a', '#c9618d'][(i / 3) % 3]!;
      c.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 5 : 15;
        c.lineTo(Math.cos((k * Math.PI) / 5) * r, Math.sin((k * Math.PI) / 5) * r);
      }
      c.fill();
    } else {
      c.fillStyle = '#f4e6cf';
      c.beginPath();
      c.arc(0, 0, 8, Math.PI, 0);
      c.fill();
      c.strokeStyle = 'rgba(140,100,70,0.6)';
      for (let k = -2; k <= 2; k++) {
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(k * 3.4, -7);
        c.stroke();
      }
    }
    c.restore();
  }
  // Rocks with lit tops and algae.
  for (let i = 0; i < 9; i++) {
    const x = rng.range(50, w - 50);
    const y = rng.range(70, h - 60);
    const r = rng.range(26, 50);
    shadow(c, x, y, r * 1.15, r * 0.85);
    c.save();
    c.translate(x, y);
    c.scale(1.2, 0.85);
    blob(c, 0, 0, r, '#a3adb0', '#3a444d');
    blob(c, r * 0.55, r * 0.35, r * 0.5, '#8b969b', '#333c45');
    c.restore();
    for (let k = 0; k < 14; k++)
      blob(
        c,
        x + rng.range(-r, r),
        y + rng.range(-r * 0.6, r * 0.5),
        rng.range(2, 6),
        '#8fb58a',
        '#4d7a58',
      );
  }
  // Coral gardens.
  const sets: [string, string][] = [
    ['#ff9d84', '#b8432f'],
    ['#ffc2d0', '#b84a78'],
    ['#ffd98a', '#b87a24'],
    ['#c7a6ff', '#6a3fa8'],
    ['#8ff0d8', '#1f8a84'],
  ];
  for (let i = 0; i < 17; i++) {
    const x = rng.range(40, w - 40);
    const y = rng.range(60, h - 40);
    const [lightCol, darkCol] = sets[i % sets.length]!;
    const kind = i % 4;
    if (kind === 0) {
      shadow(c, x, y, 44, 34);
      for (let k = 0; k < 30; k++)
        blob(
          c,
          x + rng.range(-36, 36),
          y + rng.range(-28, 28),
          rng.range(5, 12),
          lightCol,
          darkCol,
        );
    } else if (kind === 1) {
      shadow(c, x, y, 40, 34);
      blob(c, x, y, 38, lightCol, darkCol);
      c.strokeStyle = 'rgba(70,20,30,0.35)';
      c.lineWidth = 3;
      for (let k = 0; k < 7; k++) {
        c.beginPath();
        c.arc(
          x + rng.range(-16, 16),
          y + rng.range(-16, 16),
          rng.range(8, 18),
          rng.range(0, 6),
          rng.range(6, 9),
        );
        c.stroke();
      }
    } else if (kind === 2) {
      shadow(c, x, y, 42, 30);
      c.lineCap = 'round';
      for (let k = 0; k < 13; k++) {
        const a = (k / 13) * Math.PI * 2;
        const len = rng.range(22, 46);
        const ex = x + Math.cos(a) * len;
        const ey = y + Math.sin(a) * len * 0.85;
        c.strokeStyle = darkCol;
        c.lineWidth = 11;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(ex, ey);
        c.stroke();
        c.strokeStyle = lightCol;
        c.lineWidth = 5;
        c.stroke();
        blob(c, ex, ey, 7, '#ffffff', lightCol);
      }
    } else {
      shadow(c, x, y, 40, 22);
      c.strokeStyle = darkCol;
      c.lineWidth = 2.5;
      for (let k = -9; k <= 9; k++) {
        c.beginPath();
        c.moveTo(x, y + 26);
        c.quadraticCurveTo(x + k * 3, y, x + k * 5, y - 30 + Math.abs(k) * 2);
        c.stroke();
      }
      c.fillStyle = lightCol;
      c.globalAlpha = 0.5;
      c.beginPath();
      c.moveTo(x, y + 28);
      c.quadraticCurveTo(x - 62, y - 20, x - 40, y - 24);
      c.quadraticCurveTo(x, y - 52, x + 40, y - 24);
      c.quadraticCurveTo(x + 62, y - 20, x, y + 28);
      c.fill();
      c.globalAlpha = 1;
    }
  }
}
