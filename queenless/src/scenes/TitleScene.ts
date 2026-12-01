import Phaser from 'phaser';
import { sound } from '../audio/Sound';
import { PALETTE } from '../config/gameConfig';
import { progress } from '../config/progress';
import { LEVELS } from '../levels';
import { Button } from '../ui/Button';
import { requestTutorial } from '../ui/Coach';
import { light } from '../ui/fx';
import { toggleFullscreen } from '../ui/fullscreen';
import { CHARACTER_ORDER } from '../content/characters';
import { beeKey } from '../render/art';
import { comb } from '../render/meadow';
import { Menu } from '../ui/Menu';
import { TEXT_STYLES } from '../ui/text';

/** How many levels have a saved best score, used to gate the next one and the title's label. */
export function clearedCount(): number {
  return LEVELS.filter((l) => progress().best[l.id]).length;
}

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create(): void {
    const { height } = this.scale;
    this.cameras.main.setBackgroundColor(PALETTE.night).fadeIn(300);
    comb(this);
    // Buzzby and the crew, circling a flower on the left; the menu stays on the right.
    const cx = 370;
    const cy = 470;
    light(this, cx, cy, PALETTE.honey, 260, 0.45);
    this.add.image(cx, cy, 'flower-rose').setScale(5);
    const crew = CHARACTER_ORDER.map((id) => ({
      id,
      img: this.add.image(0, 0, beeKey(id, 0)).setScale(id === 'buzzby' ? 3.4 : 2.1),
    }));
    const place = (t: number) =>
      crew.forEach((c, i) => {
        const a = t / 2600 + (i / crew.length) * Math.PI * 2;
        const r = 205;
        c.img
          .setPosition(cx + Math.cos(a) * r * 1.15, cy + Math.sin(a) * r * 0.72)
          .setRotation(Math.atan2(Math.cos(a) * 0.72, -Math.sin(a) * 1.15) + Math.PI / 2)
          .setTexture(beeKey(c.id, progress().reducedEffects ? 0 : Math.floor(t / 60 + i) % 2));
      });
    place(0);
    if (!progress().reducedEffects) this.events.on(Phaser.Scenes.Events.UPDATE, place);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      this.events.off(Phaser.Scenes.Events.UPDATE, place),
    );
    new Button(this, 122, 42, 200, 52, '-80 STUDIOS', () => (window.location.href = '../'));
    this.add
      .text(cx, 140, 'QUEENLESS', { ...TEXT_STYLES.display, fontSize: '88px' })
      .setOrigin(0.5)
      .setStroke('#1a120a', 14);
    this.add
      .text(cx, 214, 'One colony. No queen. Every bee matters.', {
        ...TEXT_STYLES.hud,
        color: PALETTE.textMoss,
      })
      .setOrigin(0.5)
      .setStroke('#1a120a', 6);

    const cleared = clearedCount();
    const next = LEVELS[Math.min(cleared, LEVELS.length - 1)] ?? LEVELS[0]!;
    const menuItems = [
      {
        label: () => (cleared > 0 ? `CONTINUE: ${next.name.toUpperCase()}` : 'PLAY'),
        action: () =>
          progress().seenIntro
            ? this.scene.start('Level', { levelId: next.id })
            : this.scene.start('Intro'),
      },
      {
        label: () => 'HOW TO PLAY',
        action: () => {
          requestTutorial('basics');
          this.scene.start('Level', { levelId: 'level-1' });
        },
      },
      { label: () => 'LEVELS', action: () => this.scene.start('LevelSelect') },
      {
        label: () => {
          const best = progress().bestQueenless;
          return `QUEENLESS MODE${best.score ? `  (best ${best.score}, ${best.seconds}s)` : ''}`;
        },
        action: () => this.scene.start('Level', { queenlessMode: true }),
      },
      { label: () => 'SETTINGS & ACCESSIBILITY', action: () => this.scene.start('Settings') },
      {
        label: () => 'WATCH THE OPENING',
        action: () => this.scene.start('Intro', { replay: true }),
      },
      { label: () => 'DID YOU KNOW?', action: () => this.scene.start('Ending') },
      ...(this.sys.game.device.fullscreen.available
        ? [{ label: () => 'FULL SCREEN', action: () => toggleFullscreen(this) }]
        : []),
    ];
    // Seven or eight finger-sized rows down the right side.
    const gap = Math.min(82, Math.floor((height - 90) / menuItems.length));
    new Menu(this, menuItems, 940, (height - gap * (menuItems.length - 1)) / 2 - 10, 500, gap);
    this.add.text(20, height - 34, 'A Minus 80 Studios game', TEXT_STYLES.hint);
    sound.playSong('title');
  }
}
