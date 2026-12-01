import Phaser from 'phaser';
import { BOSSES, BOSS_STAGES, interaction } from '../content/characters';
import { PALETTE, ZOOM } from '../config/gameConfig';
import { TouchControls } from '../input/TouchControls';
import { GAME } from '../config/tuning';
import { progress } from '../config/progress';
import { progressOf, stageOf, timeLeft } from '../systems/boss';
import type { StageScene } from './StageScene';
import { ControlHints, type PowerLabel } from '../ui/ControlHints';
import { TEXT_STYLES } from '../ui/text';

// The heads-up display, drawn crisp at screen resolution on top of the zoomed-in stage.
export class HudScene extends Phaser.Scene {
  private stage!: StageScene;
  private g!: Phaser.GameObjects.Graphics;
  private heroText!: Phaser.GameObjects.Text;
  private infoText!: Phaser.GameObjects.Text;
  private bossTexts: Phaser.GameObjects.Text[] = [];
  private badges: Phaser.GameObjects.Text[] = [];
  private touch: TouchControls | null = null;
  private hints!: ControlHints;
  private banner!: Phaser.GameObjects.Text;
  private bannerSub!: Phaser.GameObjects.Text;

  constructor() {
    super('Hud');
  }

  create(data: { stage: StageScene; bannerTitle?: string; bannerSub?: string }): void {
    this.stage = data.stage;
    this.g = this.add.graphics();
    this.heroText = this.add.text(20, 52, '', { ...TEXT_STYLES.hud, fontSize: '22px' });
    this.infoText = this.add.text(20, 80, '', {
      ...TEXT_STYLES.hud,
      fontSize: '20px',
      color: PALETTE.textDim,
    });
    const s = this.stage.game$;
    this.bossTexts = s.bosses.map(() =>
      this.add
        .text(0, 0, '', { ...TEXT_STYLES.hud, fontSize: '20px', align: 'right' })
        .setOrigin(1, 0),
    );
    this.badges = s.bosses.map(() =>
      this.add
        .text(0, 0, '', {
          ...TEXT_STYLES.hud,
          fontSize: '20px',
          backgroundColor: '#0d0a1fdd',
          padding: { x: 6, y: 3 },
        })
        .setOrigin(0.5, 1),
    );
    const { width, height } = this.scale;
    this.banner = this.add
      .text(width / 2, height * 0.3, '', { ...TEXT_STYLES.title, align: 'center' })
      .setOrigin(0.5)
      .setDepth(60)
      .setAlpha(0);
    this.bannerSub = this.add
      .text(width / 2, height * 0.3 + 56, '', {
        ...TEXT_STYLES.body,
        fontSize: '32px',
        fontStyle: 'bold',
        align: 'center',
        wordWrap: { width: width * 0.8 },
      })
      .setOrigin(0.5)
      .setDepth(60)
      .setAlpha(0);
    this.touch = new TouchControls(this, () => this.stage.pause());
    this.hints = new ControlHints(this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.touch?.destroy());
    // called from here, not by Stage right after launch(): launch() queues Hud's own create()
    // rather than running it inline, so calling flashBanner() immediately after launch() would
    // hit these fields before this method ever set them.
    if (data.bannerTitle) this.flashBanner(data.bannerTitle, data.bannerSub ?? '');
  }

  /** A stage-start banner, shown here (not in Stage) so it renders at screen size, not zoomed. */
  flashBanner(text: string, sub = ''): void {
    this.banner.setText(text).setAlpha(1);
    this.bannerSub.setText(sub).setAlpha(sub ? 1 : 0);
    this.tweens.add({
      targets: sub ? [this.banner, this.bannerSub] : [this.banner],
      alpha: 0,
      delay: 1900,
      duration: 700,
    });
  }

  override update(time: number): void {
    const s = this.stage.game$;
    const g = this.g;
    g.clear();

    // health as little capsids
    for (let i = 0; i < s.maxHp; i++) {
      const x = 24 + i * 30;
      g.fillStyle(i < s.hp ? PALETTE.gold : 0x3a3050, 1).fillRect(x, 16, 22, 22);
      g.lineStyle(2, PALETTE.ink, 1).strokeRect(x, 16, 22, 22);
      if (i < s.hp) g.fillStyle(PALETTE.mint, 1).fillRect(x + 8, 22, 6, 10);
    }
    this.heroText.setText(s.hero.name);
    const powers = [
      s.sprint > 0 ? `SPRINT ${Math.ceil(s.sprint)}` : '',
      s.shield > 0 ? 'SHIELD' : '',
      s.doubleJump ? 'DOUBLE JUMP' : '',
      s.slowMotion > 0 ? `SLOW-MO ${Math.ceil(s.slowMotion)}` : '',
      s.hasKey ? 'KEY' : '',
    ].filter(Boolean);
    const clock = this.stage.data$.timeTrial ? `⏱ ${s.time.toFixed(2)}s · ` : '';
    this.infoText.setText(`${clock}◆ ${s.bits}${powers.length ? `   ${powers.join(' · ')}` : ''}`);

    // what the power button does right here: swap at a pod, or stop / freeze a machine in range
    const cx = s.player.x + s.player.w / 2;
    const cy = s.player.y + s.player.h / 2;
    const atPod = s.pods.some((p) => Math.abs(p.x - cx) < 20 && Math.abs(p.y - cy) < 28);
    let power: PowerLabel = atPod ? 'SWAP' : 'POWER';
    let hot = atPod;

    // boss countdown panels, top right
    const cam = this.stage.cameras.main;
    s.bosses.forEach((boss, i) => {
      const x = this.scale.width - 20;
      const y = 14 + i * 74;
      const w = 360;
      const role = boss.config.role;
      const stage = stageOf(boss);
      const left = Math.ceil(timeLeft(boss));
      const name = BOSSES[boss.config.kind].name;
      const roleTag = role === 'off-target' ? '✕ STOP' : role === 'desired' ? '✓ WAIT' : '✓ LEAVE';
      const status =
        boss.state === 'stopped'
          ? '✓'
          : boss.state === 'cut'
            ? role === 'off-target'
              ? 'CUT ✕'
              : 'DONE ✓'
            : boss.frozenFor > 0
              ? `❄ ${Math.ceil(boss.frozenFor)}`
              : `${left}s`;
      const t = this.bossTexts[i];
      t?.setPosition(x, y)
        .setText(`${roleTag} ${name}   ${status}`)
        .setColor(role === 'off-target' ? PALETTE.textRed : PALETTE.textMint);
      // four-part progress bar: searching, recognition, engagement, cleavage
      const by = y + 26;
      const total = boss.config.durations.reduce((a, b) => a + b, 0);
      let bx = x - w;
      boss.config.durations.forEach((d, k) => {
        const segW = (d / total) * (w - 30);
        g.fillStyle(k === 2 ? 0x5a2040 : 0x2a1b4d, 1).fillRect(bx, by, segW - 2, 14);
        bx += segW;
      });
      g.fillStyle(0x5a1020, 1).fillRect(bx, by, 28, 14); // the cut
      const p = boss.state === 'stopped' ? progressOf(boss) : progressOf(boss);
      g.fillStyle(
        role === 'off-target' ? PALETTE.red : PALETTE.turquoise,
        boss.state === 'stopped' ? 0.4 : 1,
      ).fillRect(x - w, by + 4, (w - 30) * p, 6);
      g.lineStyle(2, PALETTE.gold, 0.7).strokeRect(x - w, by, w, 14);
      // stage ticks with initials, readable without colour
      BOSS_STAGES.forEach((st, k) => {
        const off = boss.config.durations.slice(0, k).reduce((a, b) => a + b, 0) / total;
        g.fillStyle(PALETTE.white, 0.8).fillRect(x - w + (w - 30) * off, by - 4, 2, 22);
        void st;
      });

      // compatibility badge above a nearby boss
      const badge = this.badges[i];
      if (!badge) return;
      const sx = (boss.x - cam.worldView.x) * ZOOM;
      const sy = (boss.y - 70 - cam.worldView.y) * ZOOM;
      const near = Math.abs(boss.x - (s.player.x + 5)) < 140;
      if (boss.state !== 'active' || !near || sx < 0 || sx > this.scale.width) {
        badge.setVisible(false);
        return;
      }
      const inRange =
        Math.abs(boss.x - cx) <= GAME.burstRangeX && Math.abs(boss.y - 16 - cy) <= GAME.burstRangeY;
      const r = interaction(s.hero, boss.config.kind, stage);
      const stoppable = r.ok && role === 'off-target';
      if (stoppable && !atPod) {
        power = r.effect === 'freeze' ? 'FREEZE' : 'STOP';
        hot = inRange;
      }
      const button = this.input.gamepad?.pad1 ? 'X' : 'E';
      const text = r.ok
        ? r.effect === 'freeze'
          ? inRange
            ? this.touch?.active
              ? '❄ TAP FREEZE!'
              : `❄ PRESS ${button}!`
            : '▸ GET CLOSER'
          : inRange
            ? this.touch?.active
              ? '✓ TAP STOP!'
              : `✓ PRESS ${button}!`
            : '▸ GET CLOSER'
        : r.reason === 'too-late'
          ? 'TOO LATE'
          : '✕ SWAP HERO';
      badge
        .setVisible(true)
        .setPosition(sx, sy)
        .setText(role === 'off-target' || role === 'desired' ? text : '✓ LEAVE IT')
        .setColor(r.ok ? PALETTE.textMint : PALETTE.textRed);
    });
    this.hints.draw(power, hot, time, progress().reducedEffects);
    this.touch?.setPower(power, hot);
  }
}
