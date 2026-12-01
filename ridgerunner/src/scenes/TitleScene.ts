import Phaser from 'phaser';
import { music } from '../audio/Sound';
import { PALETTE } from '../config/gameConfig';
import { progress } from '../config/progress';
import { LEVELS } from '../levels';
import { WALK_FRAMES } from '../render/art';
import { drawBackdrop } from '../render/backdrop';
import { Button } from '../ui/Button';
import { requestTutorial } from '../ui/Coach';
import { light } from '../ui/fx';
import { Menu } from '../ui/Menu';
import { addCenteredText, TEXT_STYLES } from '../ui/text';

function clearedCount(): number {
  return LEVELS.filter((l) => progress().best[l.id]).length;
}

export class TitleScene extends Phaser.Scene {
  private moss!: Phaser.GameObjects.Image;

  constructor() {
    super('Title');
  }

  create(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor(PALETTE.forest).fadeIn(300);
    music.setMood('title');
    drawBackdrop(this);
    light(this, width * 0.24, height * 0.66, PALETTE.gold, 300, 0.45).setDepth(-1);
    this.moss = this.add
      .image(width * 0.24, height * 0.66, 'moss-0')
      .setScale(8)
      .setRotation(-0.35)
      .setDepth(0);
    if (!progress().reducedEffects)
      this.tweens.add({
        targets: this.moss,
        y: '+=10',
        duration: 1400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    // Always visible, not just a menu item further down: a one-click way back to the studio.
    new Button(this, 122, 42, 200, 52, '-80 STUDIOS', () => (window.location.href = '../'));
    addCenteredText(this, 116, 'RIDGERUNNER', {
      ...TEXT_STYLES.display,
      fontSize: '96px',
    }).setStroke('#14201a', 14);
    addCenteredText(this, 192, 'Follow the water. Cross the divide.', {
      ...TEXT_STYLES.hud,
      fontSize: '24px',
    }).setStroke('#14201a', 7);
    const cleared = clearedCount();
    const next = LEVELS[Math.min(cleared, LEVELS.length - 1)] ?? LEVELS[0]!;
    new Menu(
      this,
      [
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
          label: () =>
            `BEYOND THE DIVIDE${progress().best['beyond'] ? `  (best ${progress().best['beyond']!.score})` : ''}`,
          action: () => this.scene.start('Level', { beyond: true }),
        },
        { label: () => 'SETTINGS & ACCESSIBILITY', action: () => this.scene.start('Settings') },
        { label: () => 'DID YOU KNOW?', action: () => this.scene.start('Ending') },
      ],
      width / 2 + 220,
      262,
      520,
      78,
    );
    this.add.text(20, height - 34, 'A Minus 80 Studios game', TEXT_STYLES.hint);
  }

  override update(time: number): void {
    if (!progress().reducedEffects)
      this.moss.setTexture(`moss-${Math.floor(time / 180) % WALK_FRAMES}`);
  }
}
