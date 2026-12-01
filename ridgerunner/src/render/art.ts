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
function drawMoss(g: Phaser.GameObjects.Graphics, step: number): void {
  const phase = (step / WALK_FRAMES) * Math.PI * 2;
  // the spine: a gentle wave that grows toward the tail
  const at = (x: number) => 14 + Math.sin(phase + x * 0.17) * 2.6 * (1 - x / 46);
  const girth = (x: number) =>
    x < 16 ? 1 + (x / 16) * 3 : x < 34 ? 4 + Math.sin(((x - 16) / 18) * Math.PI) * 1.1 : 3.8;
  const BODY = 0x8a5a36;
  const BODY_LIGHT = 0xb27c48;
  const BODY_DARK = 0x5c3820;

  // legs under the body, stepping in diagonal pairs, with little toes
  const swing = Math.sin(phase) * 2.4;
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
  for (let x = 2; x <= 37; x += 0.5) g.fillCircle(x, at(x), girth(x));
  // the head: wider and rounder than the body
  const hy = at(40);
  g.fillEllipse(40, hy, 11.5, 10.4);
  // light dorsal stripe, darker flanks, dark spots
  g.fillStyle(BODY_LIGHT, 0.9);
  for (let x = 3; x <= 41; x += 0.5) g.fillCircle(x, at(x) - 0.5, girth(x) * 0.42);
  g.fillStyle(BODY_DARK, 0.28);
  for (let x = 4; x <= 36; x += 0.5) g.fillCircle(x, at(x) + girth(x) * 0.72, girth(x) * 0.3);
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
    g.fillCircle(x, at(x) + o, r);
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

export const WALK_FRAMES = 4;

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
  for (let step = 0; step < WALK_FRAMES; step++)
    sharpTexture(scene, `moss-${step}`, 48, 28, (g) => drawMoss(g, step), { outline: '#24160d' });
  sharpTexture(scene, 'drop', 24, 26, drawDrop);
}
