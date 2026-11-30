import Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';
import { lightShafts, motes, vignette } from '../ui/fx';
import { drawSediment } from './marsh';

/** The quiet underground backdrop behind results, the ending and the science pages. */
export function stage(scene: Phaser.Scene): void {
  const { width, height } = scene.scale;
  drawSediment(scene, 12)
    .setPosition(0, 0)
    .setDisplaySize(width, height)
    .setAlpha(0.55)
    .setDepth(-5);
  lightShafts(scene, PALETTE.mint, 4, 0.07, height, -4);
  motes(scene, { color: [PALETTE.mint, PALETTE.cyan], count: 24, depth: -3, alpha: 0.3 });
  vignette(scene, 0x0a0705, 0.8, -2);
}
