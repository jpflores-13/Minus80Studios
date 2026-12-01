import Phaser from 'phaser';

// Code-drawn placeholder art, drawn at 8x. Load an image under the same key to replace any of it.

import { sharpTexture } from '../ui/hires';

/** Moss from above: a long, sinuous salamander body (not three stacked blobs), a distinctly
 * wider head, four small splayed legs, and a tapering tail — cuter and warmer-toned than the
 * old placeholder, still a code-drawn silhouette in the style of a Pacific Northwest woodland
 * salamander (an Ensatina or Pacific giant salamander build, not a newt or a lizard; see
 * docs/SCIENCE.md for what Moss's real-world counterpart, the Cascade torrent salamander,
 * actually looks like — this is a gameplay-readable abstraction of that general body type, not
 * a claim about its exact proportions). Faces +x (heading 0); origin sits near MOSS_ORIGIN_X.
 */
function drawMoss(g: Phaser.GameObjects.Graphics, phase: number, lift = 0): void {
  const CY = 20;
  // the spine: a wave that starts at the still head and grows toward the tail tip
  const sway = (x: number) => ((40 - x) / 40) ** 1.6 * 4.6;
  const at = (x: number) => CY + (x < 40 ? Math.sin(phase + x * 0.13) * sway(x) * (1 - lift) : 0);
  const girth = (x: number) =>
    x < 16 ? 1 + (x / 16) * 3 : x < 34 ? 4 + Math.sin(((x - 16) / 18) * Math.PI) * 1.1 : 3.8;
  const BODY = 0x8a5a36;
  const BODY_LIGHT = 0xb27c48;
  const BODY_DARK = 0x5c3820;
  // Raised, the tail lifts toward the viewer (so it looks bigger, with its shadow falling away
  // below it) and lashes from side to side.
  const hips = 17;
  const bend = Math.sin(phase) * 1.5;
  const tail = (u: number) => {
    const flat = { x: hips - 15 * u, y: at(hips - 15 * u), r: girth(hips - 15 * u) };
    const a = Math.PI + bend * u;
    const up = {
      x: hips + Math.cos(a) * 15.5 * u,
      y: CY + Math.sin(a) * 17 * u,
      r: 4.3 + Math.sin(u * Math.PI) * 0.5 - u * u * 2.7,
    };
    return {
      x: flat.x + (up.x - flat.x) * lift,
      y: flat.y + (up.y - flat.y) * lift,
      r: flat.r + (up.r - flat.r) * lift,
    };
  };

  // legs under the body, stepping in diagonal pairs, with little toes
  const swing = Math.sin(phase) * 2.4 * (1 - lift);
  for (const [ax, side, dir] of [
    [34, -1, 1],
    [34, 1, -1],
    [18, -1, -1],
    [18, 1, 1],
  ] as const) {
    const ay = at(ax) + side * 3;
    const fx = ax + dir * swing + (ax > 20 ? 2.5 : -2.5);
    const fy = ay + side * 6;
    g.lineStyle(2.6, 0x6e4529, 1).lineBetween(ax, ay, fx, fy);
    g.fillStyle(0x7d5233, 1).fillCircle(fx, fy, 1.6);
    for (const t of [-0.7, 0, 0.7]) {
      const a = side * 1.2 + t * 0.9;
      g.lineStyle(0.9, 0x7d5233, 1).lineBetween(
        fx,
        fy,
        fx + Math.cos(a) * 2.4,
        fy + Math.sin(a) * 2.4,
      );
    }
  }
  g.fillStyle(BODY, 1);
  for (let x = lift ? hips : 2; x <= 37; x += 0.5) g.fillCircle(x, at(x), girth(x));
  // the head: wider and rounder than the body
  const hy = at(40);
  g.fillEllipse(40, hy, 11.5, 10.4);
  // light dorsal stripe, darker flanks, dark spots
  g.fillStyle(BODY_LIGHT, 0.9);
  for (let x = lift ? hips : 3; x <= 41; x += 0.5) g.fillCircle(x, at(x) - 0.5, girth(x) * 0.42);
  g.fillStyle(BODY_DARK, 0.28);
  for (let x = lift ? hips : 4; x <= 36; x += 0.5)
    g.fillCircle(x, at(x) + girth(x) * 0.72, girth(x) * 0.3);
  g.fillStyle(BODY_DARK, 0.95);
  for (const [x, o, r] of [
    [9, -0.6, 0.8],
    [13, 1.3, 0.9],
    [17, -1.6, 1.1],
    [20.5, 1.8, 1],
    [24, -1.9, 1.2],
    [27.5, 1.9, 1.1],
    [31, -1.8, 1],
    [35, 1.4, 0.9],
    [38.5, -1.8, 0.8],
  ] as const)
    if (!lift || x > hips) g.fillCircle(x, at(x) + o, r);
  if (lift) {
    g.fillStyle(BODY_DARK, 1);
    for (let u = 0.2; u <= 1; u += 0.02) {
      const t = tail(u);
      g.fillCircle(t.x, t.y, t.r + 0.7);
    }
    for (const [color, k, o] of [
      [BODY, 1, 0],
      [BODY_LIGHT, 0.45, -0.4],
    ] as const) {
      g.fillStyle(color, 1);
      for (let u = 0; u <= 1; u += 0.02) {
        const t = tail(u);
        g.fillCircle(t.x, t.y + o, Math.max(0.6, t.r * k));
      }
    }
    g.fillStyle(BODY_DARK, 0.95);
    for (const u of [0.3, 0.55, 0.78]) {
      const t = tail(u);
      g.fillCircle(t.x, t.y + (u === 0.55 ? 1.2 : -1.2), 0.9);
    }
  }
  // big dark eyes with a bright highlight, and a faint smile
  for (const s of [-1, 1]) {
    g.fillStyle(0xe8c88a, 1).fillCircle(41.6, hy + s * 3.5, 2.3);
    g.fillStyle(0x15100c, 1).fillCircle(41.9, hy + s * 3.5, 1.9);
    g.fillStyle(0xffffff, 1).fillCircle(42.5, hy + s * 3.5 - 0.7, 0.7);
  }
  g.fillStyle(BODY_DARK, 0.8)
    .fillCircle(45, hy - 0.9, 0.35)
    .fillCircle(45, hy + 0.9, 0.35);
}

export const WALK_FRAMES = 16;
/** The tail raise: up, two waves, down. */
export const RAISE_FRAMES = 24;

/** Fraction along the moss texture's width where its logical position (and rotation pivot)
 * sits — near mid-body, slightly head-ward, matching how the collision circle in systems/game.ts
 * tracks Moss's centre of mass rather than its visual nose. */
export const MOSS_ORIGIN_X = 0.46;

export type BiomeName = 'headwater' | 'end-of-stream' | 'ridge' | 'floodplain';

/** A water drop, for the moisture bar. */
function drawDrop(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(0x3f90a8, 1).fillCircle(12, 17, 7.6).fillTriangle(12, 2, 5.4, 13.4, 18.6, 13.4);
  g.fillStyle(0x8fd4e0, 1).fillCircle(11, 16, 5);
  g.fillStyle(0xffffff, 0.9).fillEllipse(9, 14, 2.4, 4);
}

export function makeArt(scene: Phaser.Scene): void {
  for (let i = 0; i < WALK_FRAMES; i++)
    sharpTexture(scene, `moss-${i}`, 48, 40, (g) => drawMoss(g, (i / WALK_FRAMES) * Math.PI * 2), {
      outline: '#24160d',
    });
  for (let i = 0; i < RAISE_FRAMES; i++) {
    const t = i / (RAISE_FRAMES - 1);
    const lift = Math.max(0.12, Math.min(1, t * 5, (1 - t) * 5));
    sharpTexture(
      scene,
      `moss-raise-${i}`,
      48,
      40,
      (g) => drawMoss(g, t * Math.PI * 4 + 0.4, lift),
      {
        outline: '#24160d',
      },
    );
  }
  sharpTexture(scene, 'drop', 24, 26, drawDrop);
}
