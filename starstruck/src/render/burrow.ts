import Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';
import { gradient, light, motes, vignette } from '../ui/fx';

/** A warm underground backdrop for the title, results and menus. */
export function burrow(scene: Phaser.Scene): void {
  const { width, height } = scene.scale;
  gradient(scene, 'burrow', [
    [0, 0x2b1e2e],
    [0.45, 0x3b2824],
    [1, 0x140d12],
  ]).setDepth(-20);
  for (let x = 0; x < width; x += 64)
    for (let y = height - 192; y < height; y += 64)
      scene.add
        .image(x, y, `tile-soil-${(((x + y * 3) / 64) % 4) | 0}`)
        .setOrigin(0)
        .setDisplaySize(64, 64)
        .setAlpha(0.8)
        .setDepth(-19);
  for (let x = 0; x < width; x += 64)
    scene.add
      .image(x, 0, `tile-soil-${((x / 64) % 4) | 0}`)
      .setOrigin(0)
      .setDisplaySize(64, 64)
      .setAlpha(0.7)
      .setDepth(-19);
  light(scene, width * 0.22, height * 0.6, 0xff9db0, 340, 0.3).setDepth(-18);
  light(scene, width * 0.75, height * 0.3, PALETTE.amber, 380, 0.18).setDepth(-18);
  motes(scene, { color: [PALETTE.sand, PALETTE.coral, PALETTE.amber], count: 44, depth: -17 });
  vignette(scene, 0x08050c, 0.85, -16);
}
