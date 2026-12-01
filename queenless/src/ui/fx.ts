import Phaser from 'phaser';
import { KIT } from './kitConfig';

// Shared visual effects, all drawn in code. Every effect respects reduced motion, and a frame-rate
// watcher lowers the particle budget on slow phones.

let quality = 1;

/** 0 (effects off) to 1 (full). Use it to scale particle counts. */
export function fxBudget(): number {
  if (KIT.reduced()) return 0;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return quality * (coarse ? 0.6 : 1);
}

/** Drops the effect budget when the game has been running slowly for a while. */
export function watchPerformance(game: Phaser.Game): void {
  let slow = 0;
  game.events.on(Phaser.Core.Events.POST_STEP, (_t: number, delta: number) => {
    if (document.hidden) return;
    slow = game.loop.actualFps < 42 ? slow + delta : 0;
    if (slow > 2500 && quality > 0.25) {
      quality = Math.max(0.25, quality * 0.6);
      slow = 0;
    }
  });
}

function canvasTexture(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  paint: (c: CanvasRenderingContext2D) => void,
): string {
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, w, h)!;
    paint(tex.context);
    tex.refresh();
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }
  return key;
}

const css = (c: number, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

export function glowTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'fx-glow', 128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}

export function dotTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'fx-dot', 16, 16, (c) => {
    const g = c.createRadialGradient(8, 8, 0, 8, 8, 8);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 16, 16);
  });
}

/** A vertical gradient image filling the screen. Stops are [position 0–1, colour]. */
export function gradient(
  scene: Phaser.Scene,
  key: string,
  stops: [number, number][],
  x = 0,
  y = 0,
  w: number = scene.scale.width,
  h: number = scene.scale.height,
): Phaser.GameObjects.Image {
  canvasTexture(scene, `fx-grad-${key}`, 8, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    stops.forEach(([p, col]) => g.addColorStop(p, css(col)));
    c.fillStyle = g;
    c.fillRect(0, 0, 8, 256);
  });
  return scene.add.image(x, y, `fx-grad-${key}`).setOrigin(0).setDisplaySize(w, h);
}

/** Darkens the screen edges. Stays put when the camera moves. */
export function vignette(
  scene: Phaser.Scene,
  color = 0x000000,
  strength = 0.55,
  depth = 40,
): Phaser.GameObjects.Image {
  canvasTexture(scene, `fx-vignette-${color}`, 256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 70, 128, 128, 182);
    g.addColorStop(0, css(color, 0));
    g.addColorStop(1, css(color, 1));
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });
  return scene.add
    .image(scene.scale.width / 2, scene.scale.height / 2, `fx-vignette-${color}`)
    .setDisplaySize(scene.scale.width * 1.02, scene.scale.height * 1.02)
    .setAlpha(strength)
    .setScrollFactor(0)
    .setDepth(depth);
}

/** A soft additive light. */
export function light(
  scene: Phaser.Scene,
  x: number,
  y: number,
  color: number,
  radius: number,
  alpha = 0.6,
): Phaser.GameObjects.Image {
  return scene.add
    .image(x, y, glowTexture(scene))
    .setTint(color)
    .setDisplaySize(radius * 2, radius * 2)
    .setAlpha(alpha)
    .setBlendMode(Phaser.BlendModes.ADD);
}

/** Slanted shafts of light that drift slowly. */
export function lightShafts(
  scene: Phaser.Scene,
  color: number,
  count = 5,
  alpha = 0.12,
  height: number = scene.scale.height,
  depth = 1,
): Phaser.GameObjects.Image[] {
  canvasTexture(scene, 'fx-shaft', 64, 256, (c) => {
    for (let x = 0; x < 64; x++) {
      const edge = Math.sin((x / 63) * Math.PI) ** 2;
      const g = c.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, `rgba(255,255,255,${edge})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(x, 0, 1, 256);
    }
  });
  const out: Phaser.GameObjects.Image[] = [];
  for (let i = 0; i < count; i++) {
    const s = scene.add
      .image(((i + 0.5) / count) * scene.scale.width, -40, 'fx-shaft')
      .setOrigin(0.5, 0)
      .setDisplaySize(90 + ((i * 53) % 110), height * 1.2)
      .setAngle(10 + ((i * 7) % 9))
      .setTint(color)
      .setAlpha(alpha * (0.6 + ((i * 3) % 5) / 8))
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScrollFactor(0)
      .setDepth(depth);
    if (!KIT.reduced())
      scene.tweens.add({
        targets: s,
        x: s.x + 50,
        alpha: s.alpha * 0.35,
        duration: 4000 + i * 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    out.push(s);
  }
  return out;
}

/** Slow drifting specks: dust, plankton, spores, snow. */
export function motes(
  scene: Phaser.Scene,
  o: {
    color: number | number[];
    count?: number;
    speedX?: [number, number];
    speedY?: [number, number];
    scale?: [number, number];
    alpha?: number;
    depth?: number;
    area?: { x: number; y: number; w: number; h: number };
    add?: boolean;
    fixed?: boolean;
  },
): Phaser.GameObjects.Particles.ParticleEmitter | null {
  const budget = fxBudget();
  if (budget === 0) return null;
  const a = o.area ?? { x: 0, y: 0, w: scene.scale.width, h: scene.scale.height };
  const life = 7000;
  const count = Math.max(4, Math.round((o.count ?? 40) * budget));
  const [sx0, sx1] = o.speedX ?? [-10, 10];
  const [sy0, sy1] = o.speedY ?? [-12, 4];
  const [s0, s1] = o.scale ?? [0.15, 0.5];
  const peak = o.alpha ?? 0.6;
  const e = scene.add.particles(0, 0, dotTexture(scene), {
    x: { min: a.x, max: a.x + a.w },
    y: { min: a.y, max: a.y + a.h },
    speedX: { min: sx0, max: sx1 },
    speedY: { min: sy0, max: sy1 },
    scale: { min: s0, max: s1 },
    alpha: { onEmit: () => 0, onUpdate: (_p, _k, t) => Math.sin(t * Math.PI) * peak },
    lifespan: life,
    frequency: life / count,
    tint: o.color,
    blendMode: o.add === false ? 'NORMAL' : 'ADD',
    maxAliveParticles: count,
  });
  e.setDepth(o.depth ?? 2);
  if (o.fixed) e.setScrollFactor(0);
  e.fastForward(life);
  return e;
}

/** A one-shot spray of specks. */
export function burst(
  scene: Phaser.Scene,
  x: number,
  y: number,
  color: number | number[],
  count = 14,
  o: { speed?: number; scale?: number; life?: number; depth?: number; gravityY?: number } = {},
): void {
  const n = Math.round(count * fxBudget());
  if (n < 1) return;
  const life = o.life ?? 600;
  const speed = o.speed ?? 180;
  const e = scene.add.particles(x, y, dotTexture(scene), {
    speed: { min: speed * 0.25, max: speed },
    angle: { min: 0, max: 360 },
    scale: { start: o.scale ?? 0.7, end: 0 },
    alpha: { start: 1, end: 0 },
    lifespan: { min: life * 0.5, max: life },
    tint: color,
    gravityY: o.gravityY ?? 0,
    blendMode: 'ADD',
    emitting: false,
  });
  e.setDepth(o.depth ?? 30);
  e.explode(n);
  scene.time.delayedCall(life + 80, () => e.destroy());
}

/** An expanding ring. With reduced motion it simply fades. */
export function ring(
  scene: Phaser.Scene,
  x: number,
  y: number,
  color: number,
  radius = 60,
  depth = 30,
): void {
  const c = scene.add.circle(x, y, radius).setStrokeStyle(5, color, 1).setDepth(depth);
  if (!KIT.reduced()) c.setScale(0.15);
  scene.tweens.add({
    targets: c,
    scale: 1,
    alpha: 0,
    duration: 420,
    ease: 'Cubic.easeOut',
    onComplete: () => c.destroy(),
  });
}

/** A quick squash-and-stretch pop. */
export function pop(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Components.Transform & Phaser.GameObjects.GameObject,
  amount = 0.18,
): void {
  if (KIT.reduced() || !target.active) return;
  const t = target as unknown as { scaleX: number; scaleY: number };
  scene.tweens.add({
    targets: target,
    scaleX: t.scaleX * (1 + amount),
    scaleY: t.scaleY * (1 - amount * 0.6),
    duration: 70,
    yoyo: true,
    ease: 'Quad.easeOut',
  });
}

export function shake(scene: Phaser.Scene, ms = 120, strength = 0.005): void {
  if (!KIT.reduced()) scene.cameras.main.shake(ms, strength);
}

/** Gentle endless float, for title art. */
export function bob(
  scene: Phaser.Scene,
  targets: object | object[],
  dy = 10,
  duration = 1800,
): void {
  if (KIT.reduced()) return;
  scene.tweens.add({
    targets,
    y: `-=${dy}`,
    duration,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
}
