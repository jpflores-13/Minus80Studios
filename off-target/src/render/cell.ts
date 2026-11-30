import Phaser from 'phaser';
import { sharpCanvas } from '../ui/hires';

type Ctx = CanvasRenderingContext2D;

const rand = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function ball(c: Ctx, x: number, y: number, r: number, light: string, dark: string): void {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, light);
  g.addColorStop(1, dark);
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
}

/** Platforms made of membrane: a double row of round lipid heads with wavy tails between. */
export function makeCellArt(scene: Phaser.Scene): void {
  for (let v = 0; v < 4; v++) {
    sharpCanvas(scene, `cell-fill-${v}`, 16, 16, (c) => {
      const r = rand(v * 991 + 7);
      const g = c.createLinearGradient(0, 0, 0, 16);
      g.addColorStop(0, '#5c3f9c');
      g.addColorStop(1, '#472f80');
      c.fillStyle = g;
      c.fillRect(0, 0, 16, 16);
      for (let i = 0; i < 4; i++) {
        c.globalAlpha = 0.5;
        ball(c, 2 + r() * 12, 2 + r() * 12, 0.8 + r() * 1.8, '#9b7ce0', '#4a3288');
      }
      c.globalAlpha = 1;
    });
    sharpCanvas(scene, `cell-top-${v}`, 16, 16, (c) => {
      const g = c.createLinearGradient(0, 2, 0, 16);
      g.addColorStop(0, '#7a57c9');
      g.addColorStop(1, '#4b3288');
      c.fillStyle = g;
      c.fillRect(0, 3, 16, 13);
      c.strokeStyle = 'rgba(190,160,255,0.55)';
      c.lineWidth = 0.5;
      for (let x = 1; x < 16; x += 2) {
        c.beginPath();
        c.moveTo(x, 4);
        c.bezierCurveTo(x - 1, 6, x + 1, 7, x, 9);
        c.stroke();
      }
      for (let x = 0; x < 16; x += 2.67) {
        ball(c, x + 1.33, 10.2, 1.2, '#b79af0', '#5a3fa8');
        ball(c, x + 1.33, 2.6, 1.7, '#ffd6f5', '#c069d8');
      }
    });
  }
  sharpCanvas(scene, 'cell-shadow', 16, 16, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 14);
    g.addColorStop(0, 'rgba(5,2,20,0.55)');
    g.addColorStop(1, 'rgba(5,2,20,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 16, 16);
  });
  // Background organelles, soft and out of focus.
  sharpCanvas(scene, 'bg-mito', 64, 34, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 34);
    g.addColorStop(0, '#d8646f');
    g.addColorStop(1, '#6b2450');
    c.fillStyle = g;
    c.beginPath();
    c.roundRect(3, 4, 58, 26, 13);
    c.fill();
    c.strokeStyle = 'rgba(255,190,170,0.7)';
    c.lineWidth = 2.2;
    c.beginPath();
    for (let x = 9; x < 54; x += 6) {
      c.moveTo(x, 8);
      c.bezierCurveTo(x + 4, 14, x - 3, 18, x + 2, 25);
    }
    c.stroke();
  });
  sharpCanvas(scene, 'bg-vesicle', 30, 30, (c) => {
    const g = c.createRadialGradient(11, 10, 1, 15, 15, 14);
    g.addColorStop(0, 'rgba(190,255,235,0.9)');
    g.addColorStop(0.6, 'rgba(70,180,190,0.5)');
    g.addColorStop(1, 'rgba(60,90,200,0.75)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(15, 15, 13, 0, 7);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.7)';
    c.beginPath();
    c.ellipse(10, 9, 3, 2, -0.6, 0, 7);
    c.fill();
  });
  sharpCanvas(scene, 'bg-golgi', 70, 40, (c) => {
    for (let i = 0; i < 5; i++) {
      c.strokeStyle = ['#ffb86b', '#f08f6b', '#d8648a', '#a850a8', '#7a4ac0'][i]!;
      c.lineWidth = 4;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(8 + i * 2, 8 + i * 6);
      c.quadraticCurveTo(35, 2 + i * 7, 62 - i * 2, 8 + i * 6);
      c.stroke();
    }
  });
  sharpCanvas(scene, 'bg-dna', 60, 22, (c) => {
    for (let x = 0; x < 60; x += 1.5) {
      const a = Math.sin(x * 0.28) * 8;
      if (Math.round(x / 1.5) % 4 === 0) {
        c.strokeStyle = 'rgba(255,255,255,0.35)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x, 11 + a);
        c.lineTo(x, 11 - a);
        c.stroke();
      }
      ball(c, x, 11 + a, 1.6, '#a8e6ff', '#2c7fc0');
      ball(c, x, 11 - a, 1.6, '#ffb0d0', '#c0407a');
    }
  });
}
