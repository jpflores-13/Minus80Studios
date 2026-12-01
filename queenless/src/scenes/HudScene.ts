import Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';
import { WORLD } from '../render/meadow';
import { colonyHealth, type Site, type Worker } from '../systems/colony';
import { Button } from '../ui/Button';
import { vignette } from '../ui/fx';
import { TEXT_STYLES } from '../ui/text';
import { touchInput, type LevelScene } from './LevelScene';

// The minimap covers the same world bounds LevelScene's camera is bounded to
// — the full playable area, most of which is off the zoomed-in screen at any one time.
const { x: WORLD_X0, y: WORLD_Y0, w: WORLD_W, h: WORLD_H } = WORLD;
const MINIMAP_W = 150;
const MINIMAP_H = 118;

/** Flower: brighter honey the more nectar it's holding. Brood cell/debris: brighter rose/amber
 *  the more they need attention — "need", for those two, means a high level, not a low one. */
function siteDotColor(site: Site): { color: number; alpha: number } {
  if (site.kind === 'flower') return { color: PALETTE.honey, alpha: 0.35 + site.level * 0.65 };
  if (site.kind === 'broodCell') return { color: PALETTE.rose, alpha: 0.3 + site.level * 0.7 };
  if (site.kind === 'debris') return { color: PALETTE.amber, alpha: 0.3 + site.level * 0.7 };
  return { color: PALETTE.cream, alpha: 0.9 }; // storage
}

const BARS = [
  { icon: 'storage', color: PALETTE.honey, name: 'FOOD' },
  { icon: 'brood-cell', color: PALETTE.rose, name: 'BROOD' },
  { icon: 'debris', color: PALETTE.moss, name: 'NEST' },
] as const;

// Three bars with pictures, the clock, colony health, the Buzz Pulse button, a short banner or
// toast, and a corner minimap. Drawn at screen resolution on top of the zoomed level.
export class HudScene extends Phaser.Scene {
  private level!: LevelScene;
  private g!: Phaser.GameObjects.Graphics;
  private stickFx!: Phaser.GameObjects.Graphics;
  private clock!: Phaser.GameObjects.Text;
  private health!: Phaser.GameObjects.Text;
  private toastText!: Phaser.GameObjects.Text;
  private minimap!: Phaser.GameObjects.Graphics;
  private dusk!: Phaser.GameObjects.Rectangle;
  private pulseBtn!: Button;

  constructor() {
    super('Hud');
  }

  create(data: { level: LevelScene }): void {
    this.level = data.level;
    const { width, height } = this.scale;
    vignette(this, 0x0c0f06, 0.6, 0);
    this.dusk = this.add
      .rectangle(0, 0, width, height, 0x2b1a4a, 1)
      .setOrigin(0)
      .setAlpha(0)
      .setDepth(1);
    this.g = this.add.graphics().setDepth(40);
    this.stickFx = this.add.graphics().setDepth(40);
    BARS.forEach((bar, i) => {
      const y = 36 + i * 46;
      const icon = this.add.image(40, y, bar.icon).setDepth(42);
      icon.setScale(38 / icon.height);
      this.add
        .text(80, y, bar.name, { ...TEXT_STYLES.hud, fontSize: '16px', color: '#1a120a' })
        .setOrigin(0, 0.5)
        .setDepth(42);
    });
    this.clock = this.add
      .text(width / 2 - 62, 38, '', { ...TEXT_STYLES.hud, fontSize: '32px' })
      .setOrigin(0.5)
      .setDepth(42);
    this.health = this.add
      .text(width / 2 + 62, 38, '', { ...TEXT_STYLES.hud, fontSize: '32px' })
      .setOrigin(0.5)
      .setDepth(42);
    this.toastText = this.add
      .text(width / 2, 120, '', { ...TEXT_STYLES.title, fontSize: '30px', align: 'center' })
      .setOrigin(0.5)
      .setDepth(45)
      .setStroke('#1a120a', 8);
    this.minimap = this.add.graphics().setDepth(40);

    this.pulseBtn = new Button(
      this,
      width - 130,
      height - 160,
      200,
      110,
      'PULSE',
      () => (touchInput.pulse = true),
      PALETTE.earthLight,
    );
    this.pulseBtn.setVisible(this.level.pulseEnabled);
    const pause = new Button(this, width - 66, height - 52, 92, 72, '❚❚', () => this.level.pause());
    pause.bg.setDepth(60);
    pause.label.setDepth(61);
    if (!this.level.teaching) this.showBanner();
    const show = () => this.showBanner();
    this.level.events.on('banner', show);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.level.events.off('banner', show));
  }

  /** The level's name and one line. Play carries on underneath; it fades by itself. */
  private showBanner(): void {
    const { width, height } = this.scale;
    const { title, line } = this.level.banner;
    const items = [
      this.add
        .text(width / 2, height * 0.26, title, { ...TEXT_STYLES.display, fontSize: '54px' })
        .setOrigin(0.5)
        .setStroke('#1a120a', 10)
        .setDepth(44),
      this.add
        .text(width / 2, height * 0.26 + 52, line, { ...TEXT_STYLES.hud, fontSize: '24px' })
        .setOrigin(0.5)
        .setStroke('#1a120a', 7)
        .setDepth(44),
    ];
    this.tweens.add({
      targets: items,
      alpha: 0,
      delay: 2400,
      duration: 500,
      onComplete: () => items.forEach((o) => o.destroy()),
    });
  }

  override update(): void {
    const c = this.level.colony;
    const { width } = this.scale;
    const g = this.g;
    g.clear();
    g.fillStyle(PALETTE.ink, 0.72).fillRoundedRect(12, 8, 300, 148, 18);
    g.fillStyle(PALETTE.ink, 0.72).fillRoundedRect(width / 2 - 130, 10, 260, 56, 18);
    const values = [Math.min(100, c.foodReserves), c.broodHealth, c.nestCleanliness];
    values.forEach((v, i) => {
      const y = 22 + i * 46;
      const frac = Phaser.Math.Clamp(v / 100, 0, 1);
      g.fillStyle(0x4a3622, 1).fillRoundedRect(70, y, 228, 28, 10);
      if (frac > 0.04) {
        const w = Math.max(20, 228 * frac);
        g.fillStyle(BARS[i]!.color, 1).fillRoundedRect(70, y, w, 28, 10);
        g.fillStyle(0xffffff, 0.28).fillRoundedRect(74, y + 4, w - 8, 7, 4);
      }
      // A low bar is outlined as well as short.
      const low = frac < 0.3;
      g.lineStyle(low ? 4 : 2, low ? 0xff8a5c : PALETTE.honeyLight, low ? 1 : 0.5);
      g.strokeRoundedRect(70, y, 228, 28, 10);
    });
    const level = this.level.level;
    const left = level ? Math.max(0, level.colony.durationSeconds - c.time) : c.time;
    this.clock.setText(this.level.teaching ? '∞' : `${Math.ceil(left)}s`);
    this.health.setText(`♥ ${Math.round(colonyHealth(c))}`);
    const goal = c.queenPresent ? 0 : 0.2;
    this.dusk.setAlpha(this.dusk.alpha + (goal - this.dusk.alpha) * 0.03);

    if (this.level.pulseEnabled) {
      const ready = this.level.pulseCooldown <= 0;
      this.pulseBtn.setText(ready ? 'PULSE' : `${Math.ceil(this.level.pulseCooldown)}`);
      this.pulseBtn.setEnabled(ready);
    }

    const st = this.stickFx.clear();
    const stick = touchInput.stick;
    if (stick && this.sys.game.device.input.touch) {
      st.fillStyle(PALETTE.cream, 0.12).fillCircle(stick.x, stick.y, 66);
      st.lineStyle(3, PALETTE.cream, 0.45).strokeCircle(stick.x, stick.y, 66);
      st.fillStyle(PALETTE.honey, 0.75);
      st.fillCircle(stick.x + touchInput.dx * 44, stick.y + touchInput.dy * 44, 28);
    }

    this.drawWayHome();

    const showToast = this.level.toastUntil > this.level.time.now;
    this.toastText.setText(showToast ? this.level.toastText : '').setVisible(showToast);

    this.drawMinimap(c.sites, c.workers);
  }

  /** While carrying nectar with the honeypot off screen, an arrow at the edge points home. */
  private drawWayHome(): void {
    const c = this.level.colony;
    const home = c.sites.find((s) => s.kind === 'storage');
    const me = c.workers.find((w) => w.isPlayer);
    const view = this.level.cameras.main.worldView;
    if (!home || !me?.carrying || view.contains(home.pos.x, home.pos.y)) return;
    const { width, height } = this.scale;
    const a = Math.atan2(home.pos.y - view.centerY, home.pos.x - view.centerX);
    const reach = Math.min(
      (width / 2 - 70) / Math.max(0.01, Math.abs(Math.cos(a))),
      (height / 2 - 90) / Math.max(0.01, Math.abs(Math.sin(a))),
    );
    const at = (r: number, off = 0) => ({
      x: width / 2 + Math.cos(a) * r - Math.sin(a) * off,
      y: height / 2 + Math.sin(a) * r + Math.cos(a) * off,
    });
    const tip = at(reach);
    const l = at(reach - 40, 24);
    const r = at(reach - 40, -24);
    this.stickFx.fillStyle(PALETTE.honey, 1).fillTriangle(tip.x, tip.y, l.x, l.y, r.x, r.y);
    this.stickFx.lineStyle(4, PALETTE.ink, 1).strokeTriangle(tip.x, tip.y, l.x, l.y, r.x, r.y);
  }

  // A small always-on-screen view of the whole nest, not just the slice the zoomed camera can
  // show at once — the player, every site, and every nestmate, scaled down into one corner.
  // "A systems toy you watch as much as you play" is a lot harder to read when half of what's
  // going on is off-screen.
  private drawMinimap(sites: Site[], workers: Worker[]): void {
    const { width } = this.scale;
    const x0 = width - MINIMAP_W - 20;
    const y0 = 20;
    const toMap = (p: { x: number; y: number }) => ({
      x: x0 + ((p.x - WORLD_X0) / WORLD_W) * MINIMAP_W,
      y: y0 + ((p.y - WORLD_Y0) / WORLD_H) * MINIMAP_H,
    });

    const m = this.minimap;
    m.clear();
    m.fillStyle(0x1a120a, 0.75).fillRoundedRect(x0, y0, MINIMAP_W, MINIMAP_H, 10);

    for (const site of sites) {
      if (site.kind === 'rest') continue;
      const { color, alpha } = siteDotColor(site);
      const p = toMap(site.pos);
      m.fillStyle(color, alpha).fillCircle(p.x, p.y, site.kind === 'storage' ? 3 : 2.2);
    }

    for (const w of workers) {
      if (w.removed || w.isPlayer) continue;
      const p = toMap(w.pos);
      m.fillStyle(PALETTE.cream, 0.55).fillCircle(p.x, p.y, 1.6);
    }

    const player = workers.find((w) => w.isPlayer);
    if (player) {
      const p = toMap(player.pos);
      m.fillStyle(PALETTE.honeyLight, 1).fillCircle(p.x, p.y, 3.2);
      m.lineStyle(1, PALETTE.night, 0.8).strokeCircle(p.x, p.y, 3.2);
    }

    // The slice of the nest currently visible through the zoomed camera, so the minimap also
    // answers "where am I looking" alongside "where is everything."
    const view = this.level.cameras.main.worldView;
    const tl = toMap({ x: view.x, y: view.y });
    const br = toMap({ x: view.right, y: view.bottom });
    m.lineStyle(1, PALETTE.cream, 0.35).strokeRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);

    m.lineStyle(2, PALETTE.honey, 0.6).strokeRoundedRect(x0, y0, MINIMAP_W, MINIMAP_H, 10);
  }
}
