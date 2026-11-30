import Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';
import { gradient, light, motes, vignette } from '../ui/fx';
import { sharpCanvas } from '../ui/hires';
import { KIT } from '../ui/kitConfig';

/** Inside a bacterium: a looping tangle of DNA, drifting ribosomes and plasmids, soft light. */
export function hostInterior(scene: Phaser.Scene): void {
  const { width, height } = scene.scale;
  gradient(scene, 'host', [
    [0, 0x4a1238],
    [0.3, 0x2b1460],
    [0.7, 0x0f2a5a],
    [1, 0x0a1238],
  ]).setDepth(-20);
  light(scene, width * 0.5, height * 0.12, 0xff5f9a, 420, 0.3).setDepth(-19);
  light(scene, width * 0.2, height * 0.8, PALETTE.turquoise, 380, 0.22).setDepth(-19);
  light(scene, width * 0.9, height * 0.55, PALETTE.violet, 360, 0.3).setDepth(-19);
  sharpCanvas(scene, 'host-dna', 120, 120, (c) => {
    c.lineCap = 'round';
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 3; k++) {
      c.strokeStyle = ['rgba(120,90,220,0.55)', 'rgba(90,150,230,0.45)', 'rgba(220,120,200,0.4)'][
        k
      ]!;
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(60, 60);
      for (let i = 0; i < 22; i++)
        c.bezierCurveTo(r() * 120, r() * 120, r() * 120, r() * 120, 20 + r() * 80, 20 + r() * 80);
      c.stroke();
    }
  });
  const dna = scene.add
    .image(width / 2, height * 0.5, 'host-dna')
    .setScale(6)
    .setAlpha(0.3)
    .setDepth(-18);
  sharpCanvas(scene, 'host-ring', 30, 30, (c) => {
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(140,220,255,0.8)';
    c.beginPath();
    c.arc(15, 15, 11, 0, 7);
    c.stroke();
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(255,255,255,0.7)';
    c.beginPath();
    c.arc(14.4, 14.4, 11, 3, 5);
    c.stroke();
  });
  sharpCanvas(scene, 'host-ribo', 24, 24, (c) => {
    const ball = (x: number, y: number, q: number, a: string, b: string) => {
      const g = c.createRadialGradient(x - q * 0.3, y - q * 0.4, 0.5, x, y, q);
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, q, 0, 7);
      c.fill();
    };
    ball(12, 14, 9, '#c9a0ff', '#4a2c90');
    ball(12, 7, 6.5, '#ffb0d8', '#8a3a7a');
  });
  for (let i = 0; i < 26; i++) {
    const img = scene.add
      .image((i * 137) % width, (i * 211) % height, i % 4 === 0 ? 'host-ring' : 'host-ribo')
      .setScale(1 + (i % 3) * 0.8)
      .setAlpha(0.16 + (i % 3) * 0.07)
      .setDepth(-17);
    if (!KIT.reduced())
      scene.tweens.add({
        targets: img,
        y: img.y + 110,
        angle: 60 - (i % 5) * 24,
        duration: 7000 + i * 300,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
  }
  if (!KIT.reduced()) scene.tweens.add({ targets: dna, angle: 360, duration: 160000, repeat: -1 });
  motes(scene, {
    color: [PALETTE.mint, 0xff9ad0, 0x9fd0ff],
    count: 50,
    speedY: [20, 70],
    alpha: 0.5,
    depth: -16,
  });
  vignette(scene, 0x05020f, 0.8, -15);
}
