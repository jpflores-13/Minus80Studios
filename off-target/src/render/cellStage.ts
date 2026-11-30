import Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';
import { gradient, light, motes, vignette } from '../ui/fx';
import { KIT } from '../ui/kitConfig';

/** A glowing cell interior behind the menus, results and endings. */
export function cellStage(scene: Phaser.Scene): void {
  const { width, height } = scene.scale;
  gradient(scene, 'menu-cell', [
    [0, 0x150b3d],
    [0.5, 0x4a1c72],
    [1, 0x0b2450],
  ]).setDepth(-20);
  light(scene, width * 0.2, height * 0.3, 0xff6fd0, 380, 0.25).setDepth(-19);
  light(scene, width * 0.85, height * 0.75, PALETTE.turquoise, 420, 0.22).setDepth(-19);
  const keys = ['bg-mito', 'bg-vesicle', 'bg-golgi', 'bg-dna', 'bg-vesicle', 'ribosome'];
  for (let i = 0; i < 20; i++) {
    const img = scene.add
      .image((i * 197) % width, (i * 131) % height, keys[i % keys.length]!)
      .setScale(1.6 + (i % 4) * 0.7)
      .setAngle((i * 47) % 90)
      .setAlpha(0.3)
      .setDepth(-18);
    if (!KIT.reduced())
      scene.tweens.add({
        targets: img,
        x: img.x + 60 - (i % 5) * 26,
        y: img.y + 36 - (i % 3) * 30,
        angle: img.angle + 26,
        duration: 6000 + i * 420,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
  }
  motes(scene, { color: [PALETTE.mint, 0xffb0f0, PALETTE.gold], count: 54, depth: -17 });
  vignette(scene, 0x04010d, 0.85, -16);
}
